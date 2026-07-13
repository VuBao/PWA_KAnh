import { useMemo, useState } from "react";
import { JobCard } from "../features/jobs/components/JobCard";
import { useJobs } from "../features/jobs/hooks/useJobs";

function isStopStatus(status: string): boolean {
  return status.trim().toLowerCase() === "stop";
}

function App() {
  const { jobs: allJobs, loading, error, linksReady, refetch } = useJobs();

  // Stop jobs are hidden from the dashboard entirely — never counted, never
  // shown (even collapsed), never searchable. Everything below only ever
  // sees open listings.
  const jobs = useMemo(() => allJobs.filter((job) => !isStopStatus(job.status)), [allJobs]);

  const [selectedLocation, setSelectedLocation] = useState("");
  const [selectedBusinessType, setSelectedBusinessType] = useState("");

  // Province options are derived from the actual data (not hardcoded) and
  // sorted by how many jobs are in each one — the busiest / easiest-to-find
  // provinces show up first in the dropdown instead of alphabetical order.
  const locationOptions = useMemo(() => {
    const counts = new Map<string, number>();
    jobs.forEach((job) => job.locations.forEach((loc) => counts.set(loc, (counts.get(loc) ?? 0) + 1)));
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ja"))
      .map(([loc, count]) => ({ loc, count }));
  }, [jobs]);

  // Same idea for 経営形 (business type): the sheet often lists several
  // categories in one cell ("居酒屋・ラーメン"), so options are built from
  // the split tags (job.businessTypes), not the raw combined string —
  // otherwise every unique combination would show up as its own option.
  const businessTypeOptions = useMemo(() => {
    const counts = new Map<string, number>();
    jobs.forEach((job) => job.businessTypes.forEach((type) => counts.set(type, (counts.get(type) ?? 0) + 1)));
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ja"))
      .map(([type, count]) => ({ type, count }));
  }, [jobs]);

  const hasActiveFilters = Boolean(selectedLocation) || Boolean(selectedBusinessType);

  // Location and business-type filters combine with AND: a job must match
  // the selected province (if any) AND the selected business type (if any).
  const filteredJobs = useMemo(() => {
    return jobs.filter((job) => {
      if (selectedLocation && !job.locations.includes(selectedLocation)) return false;
      if (selectedBusinessType && !job.businessTypes.includes(selectedBusinessType)) return false;
      return true;
    });
  }, [jobs, selectedLocation, selectedBusinessType]);

  const sortedJobs = useMemo(() => {
    const statusRank = (status: string) => (status.trim() === "募集" ? 0 : 1);
    const priorityRank = (priority: string) => {
      if (priority.includes("急募")) return 1;
      if (priority.includes("おすすめ")) return 2;
      if (priority.includes("通常")) return 3;
      return 4;
    };
    return [...filteredJobs].sort((a, b) => {
      const statusDiff = statusRank(a.status) - statusRank(b.status);
      if (statusDiff !== 0) return statusDiff;
      return priorityRank(a.priority) - priorityRank(b.priority);
    });
  }, [filteredJobs]);

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-3">
              <img src="/logo.png" alt="K-Anh Jobs" className="h-12 w-12 shrink-0 object-contain" />
              <div className="min-w-0">
                <h1 className="text-xl font-bold text-slate-900">K-Anh Jobs</h1>
                <p className="break-words text-sm text-slate-500">
                  Dữ liệu tuyển dụng lấy trực tiếp từ Google Sheet ({sortedJobs.length}/{jobs.length} tin)
                </p>
              </div>
            </div>
            <button
              onClick={refetch}
              title="Bỏ qua cache theo giờ, tải dữ liệu mới nhất từ Google Sheet ngay"
              className="shrink-0 rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
            >
              Làm mới dữ liệu
            </button>
          </div>

          <div className="mt-4 flex flex-col gap-2">
            {/* Each filter is its own row (label+select never split across
                lines) so it stays readable on narrow screens like iPhone,
                instead of wrapping mid-control. */}
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="location-filter" className="text-sm text-slate-500">
                Tỉnh thành:
              </label>
              <select
                id="location-filter"
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400"
              >
                <option value="">Tất cả tỉnh thành</option>
                {locationOptions.map(({ loc, count }) => (
                  <option key={loc} value={loc}>
                    {loc} ({count})
                  </option>
                ))}
              </select>
            </div>

            {(businessTypeOptions.length > 0 || hasActiveFilters) && (
              <div className="flex flex-wrap items-center gap-2">
                {businessTypeOptions.length > 0 && (
                  <>
                    <label htmlFor="business-type-filter" className="text-sm text-slate-500">
                      Kinh doanh:
                    </label>
                    <select
                      id="business-type-filter"
                      value={selectedBusinessType}
                      onChange={(e) => setSelectedBusinessType(e.target.value)}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400"
                    >
                      <option value="">Tất cả loại hình</option>
                      {businessTypeOptions.map(({ type, count }) => (
                        <option key={type} value={type}>
                          {type} ({count})
                        </option>
                      ))}
                    </select>
                  </>
                )}

                {hasActiveFilters && (
                  <button
                    onClick={() => {
                      setSelectedLocation("");
                      setSelectedBusinessType("");
                    }}
                    className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
                  >
                    Xóa lọc
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {loading && (
          <div className="py-20 text-center text-slate-400">Đang tải dữ liệu...</div>
        )}

        {error && !loading && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-600">
            <p className="font-medium">Không tải được dữ liệu</p>
            <p className="mt-1">{error}</p>
            <button
              onClick={refetch}
              className="mt-3 rounded-md bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
            >
              Thử lại
            </button>
          </div>
        )}

        {!loading && !error && sortedJobs.length === 0 && (
          <div className="py-20 text-center text-slate-400">
            {jobs.length === 0 ? "Không có dữ liệu tuyển dụng." : "Không có job nào khớp bộ lọc hiện tại."}
          </div>
        )}

        {!loading && !error && sortedJobs.length > 0 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 items-stretch">
            {sortedJobs.map((job) => (
              <JobCard key={job.id} job={job} linksReady={linksReady} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default App;

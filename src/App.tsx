import { useMemo, useState } from "react";
import { useJobs } from "./hooks/useJobs";
import { JobCard } from "./components/JobCard";

function isStopStatus(status: string): boolean {
  return status.trim().toLowerCase() === "stop";
}

function App() {
  const { jobs, loading, error, refetch } = useJobs();
  const [selectedLocation, setSelectedLocation] = useState("");
  const [selectedBusinessTypes, setSelectedBusinessTypes] = useState<Set<string>>(new Set());

  // Province options are derived from the actual data (not hardcoded) and
  // sorted by how many jobs are in each one — the busiest / easiest-to-find
  // provinces show up first in the dropdown instead of alphabetical order.
  // Closed ("Stop") jobs are excluded: they're not searchable, so their
  // locations shouldn't inflate the counts or appear as findable options.
  const locationOptions = useMemo(() => {
    const counts = new Map<string, number>();
    jobs
      .filter((job) => !isStopStatus(job.status))
      .forEach((job) => job.locations.forEach((loc) => counts.set(loc, (counts.get(loc) ?? 0) + 1)));
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ja"))
      .map(([loc, count]) => ({ loc, count }));
  }, [jobs]);

  // Same idea for 経営形 (business type): the sheet often lists several
  // categories in one cell ("居酒屋・ラーメン"), so options are built from
  // the split tags (job.businessTypes), not the raw combined string —
  // otherwise every unique combination would show up as its own option.
  // Closed ("Stop") jobs are excluded here too, same reasoning as above.
  const businessTypeOptions = useMemo(() => {
    const counts = new Map<string, number>();
    jobs
      .filter((job) => !isStopStatus(job.status))
      .forEach((job) => job.businessTypes.forEach((type) => counts.set(type, (counts.get(type) ?? 0) + 1)));
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ja"))
      .map(([type, count]) => ({ type, count }));
  }, [jobs]);

  function toggleBusinessType(type: string) {
    setSelectedBusinessTypes((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  }

  const hasActiveFilters = Boolean(selectedLocation) || selectedBusinessTypes.size > 0;

  // Location and business-type filters combine with AND: a job must match
  // the selected province (if any) AND have at least one selected business
  // tag (if any are selected; multiple tags selected = OR between them).
  // Closed ("Stop") jobs are excluded whenever a filter is active — search
  // only surfaces open listings. With no filter active, Stop jobs still
  // show up in the full list (collapsed, expandable via the job card).
  const filteredJobs = useMemo(() => {
    return jobs.filter((job) => {
      if (hasActiveFilters && isStopStatus(job.status)) return false;
      if (selectedLocation && !job.locations.includes(selectedLocation)) return false;
      if (
        selectedBusinessTypes.size > 0 &&
        !job.businessTypes.some((type) => selectedBusinessTypes.has(type))
      )
        return false;
      return true;
    });
  }, [jobs, selectedLocation, selectedBusinessTypes, hasActiveFilters]);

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
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h1 className="text-xl font-bold text-slate-900">Job Dashboard</h1>
              <p className="text-sm text-slate-500">
                Dữ liệu tuyển dụng lấy trực tiếp từ Google Sheet ({sortedJobs.length}/{jobs.length} tin)
              </p>
            </div>
            <button
              onClick={refetch}
              title="Bỏ qua cache theo giờ, tải dữ liệu mới nhất từ Google Sheet ngay"
              className="shrink-0 rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
            >
              Làm mới dữ liệu
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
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

            {hasActiveFilters && (
              <button
                onClick={() => {
                  setSelectedLocation("");
                  setSelectedBusinessTypes(new Set());
                }}
                className="text-sm text-slate-400 hover:text-slate-600 underline"
              >
                Xóa lọc
              </button>
            )}

            {businessTypeOptions.length > 0 && (
              <details className="relative">
                <summary className="max-w-[16rem] cursor-pointer list-none truncate rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50">
                  {selectedBusinessTypes.size > 0
                    ? `Kinh doanh: ${Array.from(selectedBusinessTypes).join("・")}`
                    : "Kinh doanh"}
                </summary>
                <div className="absolute z-10 mt-1 max-h-72 w-60 overflow-y-auto rounded-md border border-slate-200 bg-white p-1.5 shadow-lg">
                  {businessTypeOptions.map(({ type, count }) => (
                    <label
                      key={type}
                      className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={selectedBusinessTypes.has(type)}
                        onChange={() => toggleBusinessType(type)}
                      />
                      <span className="flex-1 truncate">{type}</span>
                      <span className="text-xs text-slate-400">{count}</span>
                    </label>
                  ))}
                </div>
              </details>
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
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default App;

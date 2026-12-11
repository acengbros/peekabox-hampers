export default function InternalLoading() {
  return (
    <div className="min-h-screen flex bg-[#FFF5F8]">
      <div className="hidden lg:block w-64 shrink-0 bg-[#111111] border-r border-zinc-800 p-5">
        <div className="h-10 w-40 rounded-xl bg-zinc-800 animate-pulse mb-7" />
        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-10 rounded-xl bg-zinc-900 animate-pulse" />
          ))}
        </div>
      </div>
      <div className="flex-1 p-6 lg:p-8 max-w-7xl mx-auto space-y-5">
        <div className="h-8 w-56 rounded-xl bg-[#FAD1DE]/70 animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 rounded-2xl bg-white border border-[#FAD1DE] animate-pulse"
            />
          ))}
        </div>
        <div className="h-72 rounded-2xl bg-white border border-[#FAD1DE] animate-pulse" />
      </div>
    </div>
  );
}

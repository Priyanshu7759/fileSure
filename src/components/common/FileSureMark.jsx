/** FileSure wordmark. Text-only so it stays crisp at every size and needs no image asset. */
export default function FileSureMark() {
  return (
    <div className="flex items-center gap-2.5">
      <span
        aria-hidden="true"
        className="flex size-8 items-center justify-center rounded-lg bg-navy-900 font-heading text-sm font-extrabold text-white"
      >
        F
      </span>
      <div className="leading-none">
        <p className="font-heading text-[15px] font-extrabold tracking-tight text-navy-900">FileSure</p>
        <p className="mt-1 text-[11px] font-medium text-navy-400">Tarangini Intelligence</p>
      </div>
    </div>
  );
}

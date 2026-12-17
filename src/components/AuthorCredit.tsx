const AUTHOR_NAME = process.env.NEXT_PUBLIC_AUTHOR_NAME || "";
const AUTHOR_LINKEDIN = process.env.NEXT_PUBLIC_AUTHOR_LINKEDIN || "";

export function AuthorCredit({ className = "" }: { className?: string }) {
  if (!AUTHOR_NAME) return null;
  return (
    <p className={`text-[11px] text-slate-400 text-center ${className}`}>
      Desenvolvido por{" "}
      {AUTHOR_LINKEDIN ? (
        <a
          href={AUTHOR_LINKEDIN}
          target="_blank"
          rel="noopener noreferrer"
          className="text-slate-500 hover:text-[#2564cf] underline underline-offset-2"
        >
          {AUTHOR_NAME}
        </a>
      ) : (
        <span className="text-slate-500">{AUTHOR_NAME}</span>
      )}
    </p>
  );
}

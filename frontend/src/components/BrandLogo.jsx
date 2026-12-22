import { Link } from "react-router-dom";
import { Share2 } from "lucide-react";

const BrandLogo = ({ className = "", onClick }) => (
  <Link
    to="/"
    onClick={onClick}
    aria-label="ShareGB home"
    className={`inline-flex items-center gap-2.5 ${className}`}>
    <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-brand-yellow text-brand-ink shadow-[0_8px_18px_-10px_rgba(51,49,47,0.55)]">
      <Share2 className="h-4.5 w-4.5" />
      <span className="absolute -right-1 -bottom-1 h-3 w-3 rounded-full border-2 border-white bg-brand-violet" />
    </span>
    <span className="text-[1.6rem] leading-none font-extrabold tracking-[-0.045em] text-brand-ink">
      share<span className="text-brand-violet">gb</span>
    </span>
  </Link>
);

export default BrandLogo;

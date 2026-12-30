import { Lock } from "lucide-react";
import { APP_NAME, AppLogo } from "./AppLogo";

const PageLoader = () => {
  return (
    <div className="flex h-dvh w-full flex-col items-center justify-between bg-background px-6 py-12 text-foreground select-none">
      {/* Top spacer to keep logo and progress bar centered */}
      <div />

      {/* Center Logo + Progress Bar */}
      <div className="flex flex-col items-center gap-5">
        <AppLogo size={56} className="rounded-2xl shadow-sm" />

        {/* Animated Progress Bar */}
        <div className="h-1 w-40 overflow-hidden rounded-full bg-surface">
          <div className="h-full w-1/2 animate-[auth-shimmer_1.4s_ease-in-out_infinite] rounded-full bg-accent" />
        </div>
      </div>

      {/* Bottom Trust Text */}
      <div className="flex flex-col items-center gap-1 text-center">
        <span className="text-sm font-semibold tracking-tight text-foreground">
          {APP_NAME}
        </span>
        <div className="flex items-center gap-1.5 text-xs font-medium text-muted">
          <Lock className="size-3.5 text-accent" aria-hidden />
          <span>Private by default</span>
        </div>
      </div>
    </div>
  );
};

export default PageLoader;

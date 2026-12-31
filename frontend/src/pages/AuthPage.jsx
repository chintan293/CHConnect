import { AuthActionPanel } from "../components/auth/AuthActionPanel";
import AuthHeader from "../components/auth/AuthHeader";

function AuthPage() {
  return (
    <div className="box-border flex h-dvh w-full flex-col overflow-y-auto bg-background text-foreground">
      <AuthHeader />

      <main className="relative flex flex-1 flex-col items-center justify-center px-4 py-8">
        <AuthActionPanel />
      </main>
    </div>
  );
}

export default AuthPage;

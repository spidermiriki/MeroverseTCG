import { SpaceBackground } from "@/components/SpaceBackground";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen bg-mv-bg overflow-hidden flex justify-center">
      <SpaceBackground />
      <div className="relative z-10 w-full max-w-[430px] flex flex-col min-h-screen">
        {children}
      </div>
    </div>
  );
}

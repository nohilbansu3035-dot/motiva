import { TopBar } from "./TopBar";
import { AssistantProvider, AssistantPanel, AssistantFAB } from "./AIAssistant";
import { MobileGate } from "./MobileGate";

export function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AssistantProvider>
      <MobileGate>
        <div className="min-h-screen flex flex-col">
          <TopBar />
          <main className="flex-1">{children}</main>
          <AssistantFAB />
          <AssistantPanel />
        </div>
      </MobileGate>
    </AssistantProvider>
  );
}

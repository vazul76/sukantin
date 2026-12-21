import { CustomerProvider } from "@/components/customer-provider";
import { BottomNav } from "@/components/ui";

export default function CustomerLayout({ children }: { children: React.ReactNode }) {
  return (
    <CustomerProvider>
      <div className="customer-stage">
        <div className="phone-frame">
          <div className="phone-screen" id="phone-screen">
            <main className="phone-content">{children}</main>
            <BottomNav />
          </div>
        </div>
      </div>
    </CustomerProvider>
  );
}

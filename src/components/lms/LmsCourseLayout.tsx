import { useState } from "react";
import LearnerCourseHeader from "@/components/lms/LearnerCourseHeader";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";

type Props = {
  courseTitle: string;
  learnerEmail: string;
  isPreview?: boolean;
  editHref?: string;
  previewBanner?: React.ReactNode;
  sidebar: (closeSidebar: () => void) => React.ReactNode;
  mainRef?: React.RefObject<HTMLElement>;
  scrollable?: boolean;
  progressLabel?: string;
  children: React.ReactNode;
};

export default function LmsCourseLayout({ courseTitle, learnerEmail, isPreview = false, editHref,
  previewBanner, sidebar, mainRef, progressLabel, children }: Props) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  return (
    <div className="lms-learner academy-layout">
      {previewBanner}
      <LearnerCourseHeader courseTitle={courseTitle} learnerEmail={learnerEmail} isPreview={isPreview}
        onToggleSidebar={() => setSidebarOpen(v => !v)} sidebarOpen={sidebarOpen}
        progressLabel={progressLabel} editHref={editHref} />
      <div className="academy-body">
        <aside className="academy-desktop-sidebar" aria-label="Votre parcours">
          {sidebar(() => {})}
        </aside>
        <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
          <SheetContent side="left" className="lms-learner academy-mobile-sidebar" aria-describedby={undefined}>
            <SheetTitle className="sr-only">Sommaire de la formation</SheetTitle>
            {sidebar(() => setSidebarOpen(false))}
          </SheetContent>
        </Sheet>
        <main ref={mainRef} className="academy-main">{children}</main>
      </div>
    </div>
  );
}

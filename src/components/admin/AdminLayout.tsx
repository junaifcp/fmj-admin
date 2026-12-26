import React, { useState } from "react";
import { Link, useLocation, Outlet } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import {
  LayoutDashboard,
  Users,
  FileText,
  CreditCard,
  BarChart3,
  Menu,
  X,
  LogOut,
  FolderOpen,
  Building,
  Briefcase,
  Tag,
  Award,
  ChevronDown,
  ChevronRight,
  UserCircle,
  MessageCircle,
  Mail,
  Send,
  Palette,
  UserX,
  Calendar,
  CalendarCheck,
  ExternalLink,
  ShieldCheck,
  ClipboardList,
  History,
  PieChart,
  Filter,
  Inbox,
  Globe,
  IndianRupee,
  Landmark,
  UserRoundSearch,
  Megaphone,
  GraduationCap,
  Undo2,
  Link2,
  Target,
  ListChecks,
  ShieldBan,
  Mails,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { clearTokenCache } from "@/utils/auth";
import { useImprovedAuth } from "@/context/ImprovedAuthContext";
import { PATHS } from "@/routes/paths";
import { crmAdminApi } from "@/api/crmAdmin";
import { jobSeekerKeys, navCountText } from "@/components/admin/recruiters/leadFormat";
import { releaseKeys } from "@/components/admin/recruiters/releaseRequestFormat";

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
  /** Paths under `href` that another item owns, so this one isn't highlighted there. */
  except?: string[];
  /** A count pill after the name (e.g. "3", "99+"); hidden when null. */
  badge?: string | null;
  /** Screen-reader words for the count, e.g. "3 to hand over". */
  badgeLabel?: string;
}

interface CollapsibleNavSection {
  name: string;
  icon: React.ComponentType<{ className?: string }>;
  items: NavItem[];
}

const AdminLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const { user } = useAdminAuth();
  const { signOut } = useImprovedAuth();

  // Lead flow 7.1: the Job seeker hand-overs still to do (one row is enough for the total).
  // No retry: before the backend ships the route answers 404 and the count just stays hidden.
  const handovers = useQuery({
    queryKey: jobSeekerKeys.count,
    queryFn: () => crmAdminApi.jobSeekerLeads({ handled: false, page: 1, limit: 1 }),
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
    retry: false,
  });
  const handoverCount = handovers.data?.total ?? 0;

  // CRM locked 87: release requests waiting for an answer (same no-retry rule as above).
  const releases = useQuery({
    queryKey: releaseKeys.count,
    queryFn: () => crmAdminApi.releaseRequestCount(),
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
    retry: false,
  });
  const releaseCount = releases.data?.pending ?? 0;

  const candidateItems: NavItem[] = [
    {
      name: "User Dashboard",
      href: "/admin/candidates/dashboard",
      icon: LayoutDashboard,
      exact: true,
    },
    { name: "Users", href: "/admin/users", icon: Users, exact: true },
    { name: "Resumes", href: "/admin/resumes", icon: FileText, exact: true },
    { name: "Plans", href: "/admin/plans", icon: CreditCard, exact: true },
    {
      name: "ATS Results",
      href: "/admin/ats-results",
      icon: BarChart3,
      exact: true,
    },
    {
      name: "FitMySkill Data",
      href: "/admin/candidates/fitmyskill-data",
      icon: Award,
      exact: true,
    },
    {
      name: "Verification",
      href: "/admin/candidates/verification",
      icon: ShieldCheck,
      exact: true,
    },
  ];

  const recruiterItems: NavItem[] = [
    {
      name: "Overview",
      href: PATHS.ADMIN.RECRUITERS_ADMIN.OVERVIEW,
      icon: LayoutDashboard,
      exact: true, // Use exact matching for sibling routes
    },
    {
      name: "All Recruiters",
      href: PATHS.ADMIN.RECRUITERS_ADMIN.LIST,
      icon: Briefcase,
      exact: true, // Use exact matching for sibling routes
    },
    {
      name: "Employer Invites",
      href: PATHS.ADMIN.RECRUITERS_ADMIN.EMPLOYER_INVITES,
      icon: Send,
      exact: true,
    },
    // CRM locked 88 (owner 2026-12-19): due follow-ups finished per recruiter per day.
    {
      name: "Follow-ups done",
      href: PATHS.ADMIN.RECRUITERS_ADMIN.FOLLOW_UPS_DONE,
      icon: CalendarCheck,
      exact: true,
    },
  ];

  // Employer admin 4.1: Employers menu. Other items arrive with their phases.
  const employerItems: NavItem[] = [
    {
      name: "Overview",
      href: PATHS.ADMIN.EMPLOYERS_ADMIN.OVERVIEW,
      icon: LayoutDashboard,
      exact: true,
    },
    {
      name: "All Employers",
      href: PATHS.ADMIN.EMPLOYERS_ADMIN.LIST,
      icon: Building,
      exact: true,
    },
    {
      name: "Post-a-Job Funnel",
      href: PATHS.ADMIN.EMPLOYERS_ADMIN.FUNNEL,
      icon: Filter,
      exact: true,
    },
    {
      name: "Job Desk",
      href: PATHS.ADMIN.EMPLOYERS_ADMIN.JOB_DESK,
      icon: ClipboardList,
      exact: true,
    },
    {
      name: "Paid Services",
      href: PATHS.ADMIN.EMPLOYERS_ADMIN.PAYMENTS,
      icon: IndianRupee,
      exact: true,
    },
    {
      // Locked 82: FitMyJob's bank / UPI / QR on every recruiter CRM invoice.
      name: "CRM Payment Details",
      href: PATHS.ADMIN.EMPLOYERS_ADMIN.CRM_PAYMENT_DETAILS,
      icon: Landmark,
      exact: true,
    },
    {
      name: "CV Drops",
      href: PATHS.ADMIN.EMPLOYERS_ADMIN.CV_DROPS,
      icon: Inbox,
      exact: true,
    },
    {
      name: "Career Pages",
      href: PATHS.ADMIN.EMPLOYERS_ADMIN.CAREER_PAGES,
      icon: Globe,
      exact: true,
    },
    {
      name: "WhatsApp",
      href: PATHS.ADMIN.EMPLOYERS_ADMIN.WHATSAPP,
      icon: MessageCircle,
      exact: true,
    },
  ];

  // Employer admin 4.1: pages shared by recruiters and employers.
  const hiringItems: NavItem[] = [
    {
      name: "Companies",
      href: PATHS.ADMIN.HIRING.COMPANIES,
      icon: Building,
      exact: true,
    },
    {
      name: "Jobs",
      href: PATHS.ADMIN.HIRING.JOBS,
      icon: FileText,
      // Admin job pipeline 3.1: not exact, so a job's page keeps "Jobs" highlighted.
    },
    {
      name: "Matching & conversion",
      href: PATHS.ADMIN.HIRING.MATCHING_CONVERSION,
      icon: Target,
      exact: true,
    },
    {
      name: "Applications",
      href: PATHS.ADMIN.HIRING.APPLICATIONS,
      icon: PieChart,
      exact: true,
    },
    {
      name: "Job seeker hand-overs",
      href: PATHS.ADMIN.HIRING.JOB_SEEKER_HANDOVERS,
      icon: UserRoundSearch,
      exact: true,
      badge: navCountText(handoverCount),
      badgeLabel: `${handoverCount} to hand over`,
    },
    {
      name: "Release requests",
      href: PATHS.ADMIN.HIRING.RELEASE_REQUESTS,
      icon: Undo2,
      exact: true,
      badge: navCountText(releaseCount),
      badgeLabel: `${releaseCount} waiting`,
    },
    {
      name: "Activity Log",
      href: PATHS.ADMIN.HIRING.ACTIVITY,
      icon: History,
      exact: true,
    },
  ];

  const managementItems: NavItem[] = [
    {
      name: "Job Titles",
      href: "/admin/management/job-titles",
      icon: Briefcase,
      exact: true,
    },
    {
      name: "Skills",
      href: "/admin/management/skills",
      icon: Tag,
      exact: true,
    },
    {
      name: "Business Data",
      href: "/admin/management/business-data",
      icon: Building,
      exact: true,
    },
    {
      name: "Employer leads",
      href: "/admin/management/employer-leads",
      icon: Megaphone,
      exact: true,
    },
    {
      name: "Institutes",
      href: PATHS.ADMIN.MANAGEMENT.INSTITUTES,
      icon: GraduationCap,
      exact: true,
    },
    {
      name: "Messages",
      href: PATHS.ADMIN.MESSAGES,
      icon: MessageCircle,
      exact: true,
    },
    {
      name: "Support Tickets",
      href: "/admin/management/support-tickets",
      icon: MessageCircle,
      exact: true,
    },
    {
      name: "Outside Links",
      href: "/admin/management/outside-links",
      icon: ExternalLink,
      exact: true,
    },
    {
      name: "Tags",
      href: "/admin/management/tags",
      icon: Tag,
      exact: true,
    },
    {
      name: "UTM links",
      href: PATHS.ADMIN.MANAGEMENT.UTM_LINKS,
      icon: Link2,
      exact: true,
    },
    {
      name: "Certificates",
      href: "/admin/management/certificates",
      icon: Award,
      exact: true,
    },
  ];

  const emailManagementItems: NavItem[] = [
    {
      name: "Email Dashboard",
      href: "/admin/email/dashboard",
      icon: LayoutDashboard,
      exact: true,
    },
    {
      name: "Email Server",
      href: "/admin/email/servers",
      icon: Mail,
      exact: true,
    },
    {
      name: "Email Templates",
      href: "/admin/email/templates",
      icon: FileText,
      exact: true,
    },
    {
      name: "Send Email",
      href: "/admin/email/send",
      icon: Send,
      exact: true,
    },
    {
      name: "Scheduled Emails",
      href: "/admin/email/scheduled",
      icon: Calendar,
      exact: true,
    },
    {
      name: "Unsubscriptions",
      href: "/admin/email/unsubscribed",
      icon: UserX,
      exact: true,
    },
  ];

  // Email marketing on SES (docs/email-marketing-ses 2.5). The old section below stays,
  // marked "(old)", until phase 5.1 retires it (locked 44). Send email (2.6) opens the
  // campaign wizard: choose a template, then upload its recipients (locked 47).
  const emailMarketingItems: NavItem[] = [
    { name: "Send email", href: "/admin/marketing/campaigns/new", icon: Send, exact: true },
    { name: "Overview", href: "/admin/marketing", icon: LayoutDashboard, exact: true },
    {
      name: "Campaigns",
      href: "/admin/marketing/campaigns",
      icon: Mails,
      except: ["/admin/marketing/campaigns/new"],
    },
    { name: "Templates", href: "/admin/marketing/templates", icon: FileText },
    { name: "Brand kit", href: "/admin/marketing/brand", icon: Palette, exact: true },
    { name: "Contact lists", href: "/admin/marketing/contact-lists", icon: ListChecks },
    { name: "Suppression", href: "/admin/marketing/suppression", icon: ShieldBan, exact: true },
  ];

  const collapsibleSections: CollapsibleNavSection[] = [
    { name: "Candidates", icon: UserCircle, items: candidateItems },
    { name: "Recruiters", icon: Briefcase, items: recruiterItems },
    { name: "Employers", icon: Building, items: employerItems },
    { name: "Hiring", icon: ClipboardList, items: hiringItems },
    { name: "Management", icon: FolderOpen, items: managementItems },
    { name: "Email marketing", icon: Megaphone, items: emailMarketingItems },
    { name: "Email Management (old)", icon: Mail, items: emailManagementItems },
  ];

  const isCurrentPath = (href: string, exact = false, except: string[] = []) => {
    if (except.includes(location.pathname)) return false;
    if (exact) {
      return location.pathname === href;
    }
    // Check if current path matches or is a sub-path (followed by /)
    return (
      location.pathname === href || location.pathname.startsWith(href + "/")
    );
  };

  const isSectionActive = (items: NavItem[]) => {
    return items.some((item) => isCurrentPath(item.href, item.exact, item.except));
  };

  // Automatically determine which sections should be open based on current route
  const getInitialOpenSections = (): Record<string, boolean> => {
    const openState: Record<string, boolean> = {};
    collapsibleSections.forEach((section) => {
      const sectionKey = section.name.toLowerCase();
      openState[sectionKey] = isSectionActive(section.items);
    });
    return openState;
  };

  const [openSections, setOpenSections] = useState<Record<string, boolean>>(
    getInitialOpenSections()
  );

  // Auto-expand section when navigating to a route within it
  React.useEffect(() => {
    const activeSection = collapsibleSections.find((section) =>
      isSectionActive(section.items)
    );
    if (activeSection) {
      const sectionKey = activeSection.name.toLowerCase();
      setOpenSections((prev) => ({
        ...prev,
        [sectionKey]: true,
      }));
    }
    // On navigation only: the sections and isSectionActive are rebuilt on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  const toggleSection = (sectionName: string) => {
    setOpenSections((prev) => ({
      ...prev,
      [sectionName.toLowerCase()]: !prev[sectionName.toLowerCase()],
    }));
  };

  const handleSignOut = async () => {
    // Clear the local flag first (same behavior as user sign-out)
    localStorage.removeItem("has-uploaded-resume");
    clearTokenCache();

    // Close sidebar (good UX on mobile)
    setSidebarOpen(false);

    try {
      // Revokes the refresh cookie, clears the memory token, and redirects to "/".
      await signOut();
    } catch (error) {
      console.error("Admin sign out error:", error);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-background/80 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-64 bg-sidebar text-sidebar-foreground border-r border-sidebar-border transform transition-transform duration-300 ease-in-out lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex items-center justify-between p-4 border-b border-sidebar-border">
          <div className="flex items-center gap-2">
            <img
              src="/images/logo.svg"
              alt="FitMyJob Logo"
              className="h-8 w-8 shrink-0"
            />
            <span className="font-sans font-semibold text-lg text-sidebar-foreground">
              Admin Portal
            </span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="lg:hidden text-sidebar-foreground hover:bg-navy-light hover:text-sidebar-foreground"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <nav className="p-4 space-y-2 overflow-y-auto max-h-[calc(100vh-200px)]">
          {/* Dashboard - Always visible */}
          <Link
            to="/admin"
            onClick={() => setSidebarOpen(false)}
            className={cn(
              "flex items-center space-x-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
              isCurrentPath("/admin", true)
                ? "bg-sidebar-primary text-sidebar-primary-foreground font-semibold"
                : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            )}
          >
            <LayoutDashboard className="h-4 w-4" />
            <span>Dashboard</span>
          </Link>

          {/* Collapsible Sections */}
          {collapsibleSections.map((section) => {
            const sectionKey = section.name.toLowerCase();
            const isOpen = openSections[sectionKey];
            const hasActiveItem = isSectionActive(section.items);

            return (
              <div key={section.name} className="space-y-1">
                {/* Section Header */}
                <button
                  onClick={() => toggleSection(section.name)}
                  className={cn(
                    "w-full flex items-center justify-between px-3 py-2 rounded-md text-sm font-medium transition-colors",
                    hasActiveItem
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  )}
                >
                  <div className="flex items-center space-x-3">
                    <section.icon className="h-4 w-4" />
                    <span>{section.name}</span>
                  </div>
                  {isOpen ? (
                    <ChevronDown className="h-4 w-4" />
                  ) : (
                    <ChevronRight className="h-4 w-4" />
                  )}
                </button>

                {/* Section Items */}
                {isOpen && (
                  <div className="ml-3 space-y-1">
                    {section.items.map((item) => {
                      const isActive = isCurrentPath(item.href, item.exact, item.except);
                      return (
                        <Link
                          key={item.name}
                          to={item.href}
                          onClick={() => setSidebarOpen(false)}
                          className={cn(
                            "flex items-center space-x-3 px-6 py-2 rounded-md text-sm font-medium transition-colors",
                            isActive
                              ? "bg-sidebar-primary text-sidebar-primary-foreground font-semibold"
                              : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                          )}
                        >
                          <item.icon className="h-3.5 w-3.5" />
                          <span className={item.badge ? "flex-1" : undefined}>{item.name}</span>
                          {item.badge && (
                            <span
                              className="min-w-5 rounded-full bg-amber-500 px-1.5 text-center text-xs font-semibold leading-5 text-white"
                              aria-label={item.badgeLabel}
                            >
                              {item.badge}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-sidebar-border">
          <div className="flex items-center space-x-3 mb-3">
            <div className="h-8 w-8 bg-navy-light rounded-full flex items-center justify-center text-sidebar-foreground text-sm font-medium">
              {user?.email?.[0]?.toUpperCase() || "A"}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-sidebar-foreground truncate">
                {user?.email}
              </p>
              <Badge
                variant="outline"
                className="text-xs border-sidebar-border text-sidebar-foreground/80 bg-transparent"
              >
                {user?.role}
              </Badge>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleSignOut}
            className="w-full justify-start text-sidebar-foreground/70 hover:bg-navy-light hover:text-sidebar-foreground"
          >
            <LogOut className="h-4 w-4 mr-2" />
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Main content */}
      <div className="lg:pl-64">
        {/* Top bar */}
        <header className="sticky top-0 z-30 h-16 flex items-center justify-between px-4 md:px-6 bg-primary text-primary-foreground">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="sm"
              className="lg:hidden text-primary-foreground hover:bg-navy-light hover:text-primary-foreground"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-4 w-4" />
            </Button>
            <span className="font-semibold">Admin Portal</span>
          </div>
        </header>

        {/* Page content */}
        <main className="p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;

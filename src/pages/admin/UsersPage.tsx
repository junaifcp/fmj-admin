import React, { useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import {
  getUsers,
  deleteUser,
  exportUsers,
  getCashfreeOrderDetails,
  activateUserPlan,
  activateResumePayment,
  getPlans,
  type UserListFilters,
} from "@/api/admin";
import { AdminUser, PaginationResponse, AdminPlan } from "@/types/admin";
import { Location } from "@/types/location";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LocationAutocomplete } from "@/components/ui/location-autocomplete";
import { SuggestionInput } from "@/components/ui/suggestion-input";
import {
  Search,
  Download,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Zap,
  FileCheck,
  Loader2,
  CheckCircle,
  XCircle,
  Filter,
  X,
} from "lucide-react";
import { toast as sonnerToast } from "sonner";
import { CandidateStatusFilter } from "@/components/admin/users/CandidateStatusFilter";
import { PlaceFilter } from "@/components/admin/users/PlaceFilter";
import { placeLabel } from "@/components/admin/users/places";
import {
  segmentLabel,
  type CandidateSegment,
} from "@/components/admin/users/candidateSegments";
import {
  readUserListUrl,
  writeUserListUrl,
} from "@/components/admin/users/userListUrl";
import { cn } from "@/lib/utils";

/** The app mounts only Sonner, so messages go there. */
const toast = ({
  title,
  description,
  variant,
}: {
  title: string;
  description?: string;
  variant?: "destructive";
}) =>
  variant === "destructive"
    ? sonnerToast.error(title, { description })
    : sonnerToast(title, { description });

/** "26 Dec 2026", or a range, for the chip above the table. */
const signupDaysLabel = ({ from, to }: { from?: string; to?: string }) => {
  const day = (d: string) =>
    new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  if (from && to) return from === to ? day(from) : `${day(from)} to ${day(to)}`;
  return from ? `from ${day(from)}` : `up to ${day(to!)}`;
};

const nonEmpty = (filters: UserListFilters): UserListFilters | undefined =>
  Object.keys(filters).length > 0 ? filters : undefined;

const UsersPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  // The dashboard cards open this page with filters in the address.
  const [linked] = useState(() => readUserListUrl(searchParams));
  const [users, setUsers] = useState<PaginationResponse<AdminUser> | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);

  // Filter state
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [filterLocation, setFilterLocation] = useState<Location | null>(null);
  const [filterRadius, setFilterRadius] = useState<number>(50000); // Default 50km in meters
  const [filterSkills, setFilterSkills] = useState<string[]>([]);
  const [filterJobTitles, setFilterJobTitles] = useState<string[]>([]);
  const [filterDateFrom, setFilterDateFrom] = useState(
    linked.dateRange?.from ?? ""
  );
  const [filterDateTo, setFilterDateTo] = useState(linked.dateRange?.to ?? "");
  const [filterSegments, setFilterSegments] = useState<CandidateSegment[]>(
    linked.segments ?? []
  );
  const [filterPlaces, setFilterPlaces] = useState<string[]>(
    linked.places ?? []
  );
  // What the list (and Export) uses: set on Apply, not while typing in the panel.
  const [appliedFilters, setAppliedFilters] = useState<
    UserListFilters | undefined
  >(nonEmpty(linked));
  const hasActiveFilters = !!appliedFilters;
  const [exporting, setExporting] = useState(false);

  // Delete user dialog state
  const [userToDelete, setUserToDelete] = useState<AdminUser | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Activate Plan Modal state
  const [isActivatePlanModalOpen, setIsActivatePlanModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [cashfreeOrderId, setCashfreeOrderId] = useState("");
  const [orderDetails, setOrderDetails] = useState<any | null>(null);
  const [checkingOrder, setCheckingOrder] = useState(false);
  const [orderCheckError, setOrderCheckError] = useState<string | null>(null);
  const [availablePlans, setAvailablePlans] = useState<AdminPlan[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [activatingPlan, setActivatingPlan] = useState(false);
  const [activationResult, setActivationResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);

  const [isResumePaymentModalOpen, setIsResumePaymentModalOpen] =
    useState(false);
  const [resumePlans, setResumePlans] = useState<AdminPlan[]>([]);
  const [resumePlanId, setResumePlanId] = useState("");
  const [loadingResumePlans, setLoadingResumePlans] = useState(false);
  const [activatingResume, setActivatingResume] = useState(false);
  const [resumeActivationResult, setResumeActivationResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);

  // Only the newest list request may fill the table.
  const latestFetch = useRef(0);

  /** The filter panel's current values (undefined when nothing is set). */
  const panelFilters = (): UserListFilters | undefined => {
    const filters: UserListFilters = {};
    if (filterLocation && filterLocation.lat && filterLocation.lng) {
      filters.location = {
        lat: filterLocation.lat,
        lng: filterLocation.lng,
        radius: filterRadius,
      };
    }
    if (filterSkills.length > 0) filters.skills = filterSkills;
    if (filterJobTitles.length > 0) filters.jobTitles = filterJobTitles;
    if (filterDateFrom || filterDateTo) {
      filters.dateRange = { from: filterDateFrom, to: filterDateTo };
    }
    if (filterSegments.length > 0) filters.segments = filterSegments;
    if (filterPlaces.length > 0) filters.places = filterPlaces;
    return nonEmpty(filters);
  };

  const fetchUsers = async (
    page = 1,
    searchTerm = "",
    filters: UserListFilters | undefined = appliedFilters
  ) => {
    const request = ++latestFetch.current;
    const isLatest = () => request === latestFetch.current;
    try {
      setLoading(true);
      setError(null);
      const data = await getUsers(page, 20, searchTerm, filters);
      if (isLatest()) setUsers(data);
    } catch (err) {
      if (isLatest()) {
        setError(err instanceof Error ? err.message : "Failed to load users");
      }
    } finally {
      if (isLatest()) setLoading(false);
    }
  };

  useEffect(() => {
    const debounceTimer = setTimeout(() => {
      fetchUsers(1, search, appliedFilters);
      setCurrentPage(1);
    }, 300);

    return () => clearTimeout(debounceTimer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, appliedFilters]);

  // The address this page last wrote or read; any other one is a link or Back/Forward.
  const knownUrl = useRef(searchParams.toString());

  /** Use these filters for the list and Export, and keep the address in step. */
  const applyFilters = (next: UserListFilters | undefined) => {
    setAppliedFilters(next);
    setSelectedUsers([]);
    const params = writeUserListUrl(next);
    if (params.toString() !== knownUrl.current) {
      knownUrl.current = params.toString();
      setSearchParams(params);
    }
  };

  useEffect(() => {
    if (searchParams.toString() === knownUrl.current) return;
    knownUrl.current = searchParams.toString();
    const fromUrl = readUserListUrl(searchParams);
    setFilterSegments(fromUrl.segments ?? []);
    setFilterPlaces(fromUrl.places ?? []);
    setFilterDateFrom(fromUrl.dateRange?.from ?? "");
    setFilterDateTo(fromUrl.dateRange?.to ?? "");
    setSelectedUsers([]);
    // Distance, skills and job titles are not in the address: they stay as they are.
    setAppliedFilters((prev) => {
      const { segments: _s, places: _p, dateRange: _d, ...rest } = prev ?? {};
      return nonEmpty({ ...rest, ...fromUrl });
    });
  }, [searchParams]);

  const openDeleteDialog = (user: AdminUser) => {
    setUserToDelete(user);
    setDeleteConfirmText("");
    setDeleteError(null);
  };

  const closeDeleteDialog = () => {
    if (deleting) return;
    setUserToDelete(null);
    setDeleteConfirmText("");
    setDeleteError(null);
  };

  const deleteConfirmed =
    !!userToDelete &&
    deleteConfirmText.trim().toLowerCase() ===
      (userToDelete.email || "").trim().toLowerCase();

  const handleDeleteUser = async () => {
    if (!userToDelete || !deleteConfirmed) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteUser(userToDelete._id);
      toast({
        title: "User deleted",
        description: `${userToDelete.email} and all their data were removed.`,
      });
      setSelectedUsers((prev) => prev.filter((id) => id !== userToDelete._id));
      setUserToDelete(null);
      setDeleteConfirmText("");
      fetchUsers(currentPage, search, appliedFilters);
    } catch (error) {
      setDeleteError(
        error instanceof Error ? error.message : "Couldn't delete this user."
      );
    } finally {
      setDeleting(false);
    }
  };

  // Ticked rows, or (none ticked) every candidate matching the search + applied filters.
  const exportTotal = selectedUsers.length || users?.pagination.total || 0;
  const exportLabel = selectedUsers.length
    ? `Export (${selectedUsers.length} selected)`
    : `${hasActiveFilters || search ? "Export filtered" : "Export all"} (${(
        users?.pagination.total ?? 0
      ).toLocaleString("en-IN")})`;

  const handleExport = async () => {
    if (exporting || exportTotal === 0) return;
    setExporting(true);
    toast({
      title: "Preparing export",
      description: `${exportTotal.toLocaleString("en-IN")} candidates. The Excel file downloads when it's ready.`,
    });
    try {
      const { rows } = await exportUsers(selectedUsers, {
        search,
        filters: appliedFilters,
      });
      toast({
        title: "Export downloaded",
        description: `${(rows ?? exportTotal).toLocaleString("en-IN")} candidates`,
      });
    } catch (error) {
      toast({
        title: "Export failed",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setExporting(false);
    }
  };

  const handleActivatePlan = (user: AdminUser) => {
    setSelectedUser(user);
    setIsActivatePlanModalOpen(true);
    setCashfreeOrderId("");
    setOrderDetails(null);
    setOrderCheckError(null);
    setSelectedPlanId("");
    setActivationResult(null);
  };

  const handleCheckOrderStatus = async () => {
    if (!cashfreeOrderId.trim()) {
      toast({
        title: "Order ID required",
        description: "Please enter a Cashfree order ID",
        variant: "destructive",
      });
      return;
    }

    try {
      setCheckingOrder(true);
      setOrderDetails(null);
      setActivationResult(null);
      setOrderCheckError(null);

      const response = await getCashfreeOrderDetails(cashfreeOrderId.trim());
      setOrderDetails(response.order);

      // If order is paid, load available plans
      if (response.order.order_status?.toUpperCase() === "PAID") {
        const plans = await getPlans();
        setAvailablePlans(plans);
      }

      toast({
        title: "Order details retrieved",
        description: `Order status: ${response.order.order_status}`,
      });
    } catch (error: any) {
      // Extract error message from API response
      let errorMessage = "Something went wrong";

      if (error?.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error?.message) {
        errorMessage = error.message;
      } else if (typeof error === "string") {
        errorMessage = error;
      }

      setOrderCheckError(errorMessage);

      toast({
        title: "Failed to fetch order details",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setCheckingOrder(false);
    }
  };

  const handleActivateUserPlan = async () => {
    if (!selectedUser || !selectedPlanId || !cashfreeOrderId) {
      toast({
        title: "Missing information",
        description: "Please select a plan",
        variant: "destructive",
      });
      return;
    }

    try {
      setActivatingPlan(true);
      setActivationResult(null);

      const response = await activateUserPlan({
        userId: selectedUser._id,
        orderId: cashfreeOrderId.trim(),
        planId: selectedPlanId,
      });

      setActivationResult({
        success: true,
        message: response.message || "Plan activated successfully",
      });

      toast({
        title: "Success",
        description: "Plan activated successfully for the user",
      });

      // Refresh user list
      setTimeout(() => {
        fetchUsers(currentPage, search, appliedFilters);
        setIsActivatePlanModalOpen(false);
      }, 2000);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Failed to activate plan";
      setActivationResult({
        success: false,
        message: errorMessage,
      });

      toast({
        title: "Activation failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setActivatingPlan(false);
    }
  };

  const handleOpenResumePayment = async (user: AdminUser) => {
    setSelectedUser(user);
    setResumePlanId("");
    setResumeActivationResult(null);
    setIsResumePaymentModalOpen(true);

    if (resumePlans.length > 0) return;

    try {
      setLoadingResumePlans(true);
      const plans = await getPlans();
      setResumePlans(Array.isArray(plans) ? plans : []);
    } catch (error) {
      toast({
        title: "Failed to load plans",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setLoadingResumePlans(false);
    }
  };

  const handleActivateResumePayment = async () => {
    if (!selectedUser || !resumePlanId) {
      toast({
        title: "Missing information",
        description: "Please select a plan",
        variant: "destructive",
      });
      return;
    }

    try {
      setActivatingResume(true);
      setResumeActivationResult(null);

      await activateResumePayment(selectedUser._id, resumePlanId);

      setResumeActivationResult({
        success: true,
        message: "Resume payment activated",
      });

      toast({
        title: "Resume payment activated",
        description: `PDF access is on for ${selectedUser.email}`,
      });

      setTimeout(() => {
        fetchUsers(currentPage, search, appliedFilters);
        setIsResumePaymentModalOpen(false);
      }, 1200);
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Failed to activate resume payment";
      setResumeActivationResult({
        success: false,
        message: errorMessage,
      });
      toast({
        title: "Activation failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setActivatingResume(false);
    }
  };

  const formatRupees = (paise: number) => {
    const amount = Number(paise || 0) / 100;
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    }).format(amount);
  };

  // Filter handlers
  const handleApplyFilters = () => {
    // A new object each time, so the list effect refetches (once) even if already active.
    applyFilters(panelFilters());
    toast({
      title: "Filters applied",
      description: "User list updated with filters",
    });
  };

  const handleClearFilters = () => {
    setFilterLocation(null);
    setFilterRadius(50000); // Reset to default 50km
    setFilterSkills([]);
    setFilterJobTitles([]);
    setFilterDateFrom("");
    setFilterDateTo("");
    setFilterSegments([]);
    setFilterPlaces([]);
    applyFilters(undefined);
    toast({
      title: "Filters cleared",
      description: "Showing all users",
    });
  };

  /** The chips above the table: takes one status off the list at once. */
  const removeSegment = (key: CandidateSegment) => {
    const { segments = [], ...rest } = appliedFilters ?? {};
    const left = segments.filter((s) => s !== key);
    applyFilters(nonEmpty(left.length ? { ...rest, segments: left } : rest));
    setFilterSegments((prev) => prev.filter((s) => s !== key));
  };

  const removePlace = (place: string) => {
    const { places = [], ...rest } = appliedFilters ?? {};
    const left = places.filter((p) => p !== place);
    applyFilters(nonEmpty(left.length ? { ...rest, places: left } : rest));
    setFilterPlaces((prev) => prev.filter((p) => p !== place));
  };

  const removeSignupDays = () => {
    const { dateRange: _d, ...rest } = appliedFilters ?? {};
    applyFilters(nonEmpty(rest));
    setFilterDateFrom("");
    setFilterDateTo("");
  };

  const toggleFilterPanel = () => {
    setIsFilterOpen(!isFilterOpen);
  };

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription className="space-y-3">
          <p>{error}</p>
          <Button size="sm" variant="outline" onClick={handleClearFilters}>
            Clear filters and reload
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-sans font-extrabold tracking-tight">
          Users Management
        </h1>
        <p className="text-muted-foreground mt-1">
          Manage user accounts, roles, and permissions
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>All Users</CardTitle>
              <CardDescription>
                {users
                  ? `${users.pagination.total} total users`
                  : "Loading users..."}
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-4 sm:mt-0 sm:justify-end">
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search users..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-10 w-64"
                />
              </div>
              <Button
                onClick={() =>
                  fetchUsers(currentPage, search, appliedFilters)
                }
                size="sm"
                variant="outline"
                disabled={loading}
              >
                <RefreshCw
                  className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                />
              </Button>
              <Button
                onClick={handleExport}
                size="sm"
                variant="outline"
                disabled={exporting || loading || exportTotal === 0}
                title="Download as Excel"
              >
                {exporting ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Download className="h-4 w-4 mr-2" />
                )}
                {exporting ? "Exporting…" : exportLabel}
              </Button>
              <Button
                onClick={toggleFilterPanel}
                size="sm"
                variant={isFilterOpen ? "default" : "outline"}
                className={cn(
                  hasActiveFilters &&
                    !isFilterOpen &&
                    "border-primary text-primary"
                )}
              >
                <Filter className="h-4 w-4 mr-2" />
                Filter
                {hasActiveFilters && (
                  <Badge variant="secondary" className="ml-2 h-5 px-1">
                    Active
                  </Badge>
                )}
              </Button>
            </div>
          </div>
          {(!!appliedFilters?.segments?.length ||
            !!appliedFilters?.places?.length ||
            appliedFilters?.dateRange) && (
            <div className="flex flex-wrap items-center gap-2 pt-4">
              {appliedFilters.segments?.map((key) => (
                <Badge key={key} variant="secondary" className="gap-1 pr-1">
                  {segmentLabel(key)}
                  <button
                    type="button"
                    onClick={() => removeSegment(key)}
                    aria-label={`Remove filter ${segmentLabel(key)}`}
                    className="rounded-full p-0.5 hover:bg-foreground/10"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
              {appliedFilters.places?.map((place) => (
                <Badge key={place} variant="secondary" className="gap-1 pr-1">
                  Location: {placeLabel(place)}
                  <button
                    type="button"
                    onClick={() => removePlace(place)}
                    aria-label={`Remove filter location ${placeLabel(place)}`}
                    className="rounded-full p-0.5 hover:bg-foreground/10"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
              {appliedFilters.dateRange && (
                <Badge variant="secondary" className="gap-1 pr-1">
                  Signed up {signupDaysLabel(appliedFilters.dateRange)}
                  <button
                    type="button"
                    onClick={removeSignupDays}
                    aria-label="Remove filter signup dates"
                    className="rounded-full p-0.5 hover:bg-foreground/10"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              )}
            </div>
          )}
        </CardHeader>

        <CardContent>
          {loading ? (
            <div className="space-y-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center space-x-4">
                  <Skeleton className="h-12 w-12 rounded-full" />
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-4 w-48" />
                    <Skeleton className="h-3 w-32" />
                  </div>
                  <Skeleton className="h-8 w-20" />
                </div>
              ))}
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">
                      <input
                        type="checkbox"
                        checked={selectedUsers.length === users?.data.length}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedUsers(
                              users?.data.map((u) => u._id) || []
                            );
                          } else {
                            setSelectedUsers([]);
                          }
                        }}
                      />
                    </TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>Subscription</TableHead>
                    <TableHead>Resume access</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users?.data.map((user) => (
                    <TableRow key={user._id}>
                      <TableCell>
                        <input
                          type="checkbox"
                          checked={selectedUsers.includes(user._id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedUsers([...selectedUsers, user._id]);
                            } else {
                              setSelectedUsers(
                                selectedUsers.filter((id) => id !== user._id)
                              );
                            }
                          }}
                        />
                      </TableCell>
                      <TableCell>
                        <div>
                          <div className="font-medium">{user.email}</div>
                          {user.firstName && (
                            <div className="text-sm text-muted-foreground">
                              {user.firstName} {user.lastName}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {user.userSubscription &&
                        user.userSubscription.status !== "inactive" ? (
                          <div className="flex flex-col space-y-1">
                            <Badge
                              variant={
                                user.userSubscription.status === "active"
                                  ? "default"
                                  : user.userSubscription.status ===
                                    "initialized"
                                  ? "secondary"
                                  : "outline"
                              }
                            >
                              {user.userSubscription.status}
                            </Badge>
                            {user.userSubscription.endDate && (
                              <span className="text-xs text-muted-foreground">
                                Until{" "}
                                {new Date(
                                  user.userSubscription.endDate
                                ).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">No Plan</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {user.access?.resume?.status === "active" ? (
                          <div className="flex flex-col space-y-1">
                            <Badge>Active</Badge>
                            {user.access.resume.planName && (
                              <span className="text-xs text-muted-foreground">
                                {user.access.resume.planName}
                              </span>
                            )}
                            <span className="text-xs text-muted-foreground">
                              {user.access.resume.endDate
                                ? `Until ${new Date(user.access.resume.endDate).toLocaleDateString()}`
                                : "No expiry"}
                            </span>
                          </div>
                        ) : (
                          <Badge variant="outline">Inactive</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {user.createdAt
                          ? new Date(user.createdAt).toLocaleDateString()
                          : "N/A"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end space-x-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleActivatePlan(user)}
                            className="text-success hover:text-success/80"
                          >
                            <Zap className="h-4 w-4 mr-1" />
                            Activate Plan
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenResumePayment(user)}
                            className="text-primary hover:text-primary/80"
                          >
                            <FileCheck className="h-4 w-4 mr-1" />
                            Activate resume payment
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openDeleteDialog(user)}
                            className="text-destructive hover:text-destructive"
                            aria-label={`Delete ${user.email}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {/* Pagination */}
              {users && users.pagination.totalPages > 1 && (
                <div className="flex items-center justify-between mt-6">
                  <div className="text-sm text-muted-foreground">
                    Showing {(users.pagination.page - 1) * 20 + 1} to{" "}
                    {Math.min(
                      users.pagination.page * 20,
                      users.pagination.total
                    )}{" "}
                    of {users.pagination.total} users
                  </div>
                  <div className="flex items-center space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const newPage = currentPage - 1;
                        setCurrentPage(newPage);
                        fetchUsers(newPage, search, appliedFilters);
                      }}
                      disabled={currentPage <= 1}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <div className="text-sm">
                      Page {users.pagination.page} of{" "}
                      {users.pagination.totalPages}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const newPage = currentPage + 1;
                        setCurrentPage(newPage);
                        fetchUsers(newPage, search, appliedFilters);
                      }}
                      disabled={currentPage >= users.pagination.totalPages}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Activate Plan Modal */}
      <Dialog
        open={isActivatePlanModalOpen}
        onOpenChange={setIsActivatePlanModalOpen}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Activate Plan for User</DialogTitle>
            <DialogDescription>
              {selectedUser && (
                <>
                  Activating plan for: <strong>{selectedUser.email}</strong>
                  {selectedUser.firstName && (
                    <>
                      {" "}
                      ({selectedUser.firstName} {selectedUser.lastName})
                    </>
                  )}
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 mt-4">
            {/* Step 1: Enter Order ID */}
            <div className="space-y-2">
              <Label htmlFor="orderId">Cashfree Order ID</Label>
              <div className="flex space-x-2">
                <Input
                  id="orderId"
                  placeholder="Enter Cashfree order ID"
                  value={cashfreeOrderId}
                  onChange={(e) => {
                    setCashfreeOrderId(e.target.value);
                    setOrderCheckError(null);
                  }}
                  disabled={checkingOrder || !!orderDetails}
                />
                <Button
                  onClick={handleCheckOrderStatus}
                  disabled={checkingOrder || !cashfreeOrderId.trim()}
                >
                  {checkingOrder ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Checking...
                    </>
                  ) : (
                    "Check Status"
                  )}
                </Button>
              </div>
              {checkingOrder && (
                <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Fetching order details from Cashfree...</span>
                </div>
              )}
            </div>

            {/* Order Check Error */}
            {orderCheckError && (
              <Alert variant="destructive">
                <AlertDescription>
                  <div className="flex items-center space-x-2">
                    <XCircle className="h-4 w-4" />
                    <span>{orderCheckError}</span>
                  </div>
                </AlertDescription>
              </Alert>
            )}

            {/* Step 2: Show Order Details */}
            {orderDetails && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Order Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">
                        Order ID
                      </p>
                      <p className="text-sm">{orderDetails.order_id}</p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">
                        CF Order ID
                      </p>
                      <p className="text-sm">{orderDetails.cf_order_id}</p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">
                        Amount
                      </p>
                      <p className="text-sm font-semibold">
                        ₹{orderDetails.order_amount}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">
                        Status
                      </p>
                      <Badge
                        variant={
                          orderDetails.order_status === "PAID"
                            ? "default"
                            : orderDetails.order_status === "ACTIVE"
                            ? "secondary"
                            : "destructive"
                        }
                      >
                        {orderDetails.order_status}
                      </Badge>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">
                        Customer Email
                      </p>
                      <p className="text-sm">
                        {orderDetails.customer_details?.customer_email || "N/A"}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">
                        Customer Phone
                      </p>
                      <p className="text-sm">
                        {orderDetails.customer_details?.customer_phone || "N/A"}
                      </p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-sm font-medium text-muted-foreground">
                        Created At
                      </p>
                      <p className="text-sm">
                        {orderDetails.created_at
                          ? new Date(orderDetails.created_at).toLocaleString()
                          : "N/A"}
                      </p>
                    </div>
                  </div>

                  {orderDetails.order_note && (
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">
                        Note
                      </p>
                      <p className="text-sm">{orderDetails.order_note}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Step 3: Select Plan (only if order is PAID) */}
            {orderDetails &&
              orderDetails.order_status?.toUpperCase() === "PAID" && (
                <div className="space-y-2">
                  <Label htmlFor="plan">Select Plan</Label>
                  <Select
                    value={selectedPlanId}
                    onValueChange={setSelectedPlanId}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a plan" />
                    </SelectTrigger>
                    <SelectContent>
                      {availablePlans.map((plan) => (
                        <SelectItem key={plan._id} value={plan._id}>
                          {plan.name} - {formatRupees(plan.price)} (
                          {plan.durationMonths} months)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

            {/* Step 4: Activate Plan Button */}
            {orderDetails &&
              orderDetails.order_status?.toUpperCase() === "PAID" &&
              selectedPlanId && (
                <Button
                  onClick={handleActivateUserPlan}
                  disabled={activatingPlan}
                  className="w-full"
                >
                  {activatingPlan ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Activating Plan...
                    </>
                  ) : (
                    <>
                      <Zap className="h-4 w-4 mr-2" />
                      Activate Plan
                    </>
                  )}
                </Button>
              )}

            {/* Order Status Warning */}
            {orderDetails &&
              orderDetails.order_status?.toUpperCase() !== "PAID" && (
                <Alert>
                  <AlertDescription>
                    <div className="flex items-center space-x-2">
                      <XCircle className="h-4 w-4 text-destructive" />
                      <span>
                        Order status is{" "}
                        <strong>{orderDetails.order_status}</strong>. Only PAID
                        orders can be used to activate plans.
                      </span>
                    </div>
                  </AlertDescription>
                </Alert>
              )}

            {/* Activation Result */}
            {activationResult && (
              <Alert
                variant={activationResult.success ? "default" : "destructive"}
              >
                <AlertDescription>
                  <div className="flex items-center space-x-2">
                    {activationResult.success ? (
                      <CheckCircle className="h-4 w-4 text-success" />
                    ) : (
                      <XCircle className="h-4 w-4" />
                    )}
                    <span>{activationResult.message}</span>
                  </div>
                </AlertDescription>
              </Alert>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={isResumePaymentModalOpen}
        onOpenChange={setIsResumePaymentModalOpen}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Activate resume payment</DialogTitle>
            <DialogDescription>
              {selectedUser && (
                <>
                  Grants PDF download for <strong>{selectedUser.email}</strong>
                  {selectedUser.firstName && (
                    <>
                      {" "}
                      ({selectedUser.firstName} {selectedUser.lastName})
                    </>
                  )}
                  . Jobs and mentor stay as they are.
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label htmlFor="resumePlan">Select plan</Label>
              {loadingResumePlans ? (
                <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Loading plans...</span>
                </div>
              ) : (
                <Select value={resumePlanId} onValueChange={setResumePlanId}>
                  <SelectTrigger id="resumePlan">
                    <SelectValue placeholder="Choose a plan" />
                  </SelectTrigger>
                  <SelectContent>
                    {resumePlans.map((plan) => (
                      <SelectItem key={plan._id} value={plan._id}>
                        {plan.name} - {formatRupees(plan.price)} (
                        {plan.durationMonths > 0
                          ? `${plan.durationMonths} months`
                          : "no expiry"}
                        )
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <Button
              onClick={handleActivateResumePayment}
              disabled={activatingResume || !resumePlanId}
              className="w-full"
            >
              {activatingResume ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Activating...
                </>
              ) : (
                <>
                  <FileCheck className="h-4 w-4 mr-2" />
                  Activate resume payment
                </>
              )}
            </Button>

            {resumeActivationResult && (
              <Alert
                variant={
                  resumeActivationResult.success ? "default" : "destructive"
                }
              >
                <AlertDescription>
                  <div className="flex items-center space-x-2">
                    {resumeActivationResult.success ? (
                      <CheckCircle className="h-4 w-4 text-success" />
                    ) : (
                      <XCircle className="h-4 w-4" />
                    )}
                    <span>{resumeActivationResult.message}</span>
                  </div>
                </AlertDescription>
              </Alert>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Filter Panel */}
      {isFilterOpen && (
        <div className="fixed top-0 right-0 h-full w-96 max-w-full bg-background border-l shadow-lg z-50 overflow-y-auto">
          <div className="p-6 space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Filters</h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={toggleFilterPanel}
                className="h-8 w-8 p-0"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <CandidateStatusFilter
              value={filterSegments}
              onChange={setFilterSegments}
            />

            <div
              role="group"
              aria-label="Location"
              className="space-y-3"
            >
              <Label>Location</Label>
              <PlaceFilter value={filterPlaces} onChange={setFilterPlaces} />
            </div>

            {/* Distance Filter */}
            <div className="space-y-3">
              <Label>Near a place</Label>
              <LocationAutocomplete
                value={filterLocation}
                onChange={setFilterLocation}
                placeholder="Search for a location..."
                allowManual={false}
              />

              {/* Radius Selection */}
              <div className="space-y-2">
                <Label className="text-sm text-muted-foreground">
                  Search Radius
                </Label>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant={filterRadius === 50000 ? "default" : "outline"}
                    size="sm"
                    onClick={() => setFilterRadius(50000)}
                    className="rounded-full px-4"
                  >
                    50 km
                  </Button>
                  <Button
                    type="button"
                    variant={filterRadius === 80000 ? "default" : "outline"}
                    size="sm"
                    onClick={() => setFilterRadius(80000)}
                    className="rounded-full px-4"
                  >
                    80 km
                  </Button>
                  <Button
                    type="button"
                    variant={filterRadius === 100000 ? "default" : "outline"}
                    size="sm"
                    onClick={() => setFilterRadius(100000)}
                    className="rounded-full px-4"
                  >
                    100 km
                  </Button>
                </div>
              </div>

              <p className="text-xs text-muted-foreground">
                Find users within {filterRadius / 1000}km of the selected
                location
              </p>
            </div>

            {/* Skills Filter */}
            <div className="space-y-2">
              <Label>Skills</Label>
              <SuggestionInput
                type="skills"
                value={filterSkills}
                onChange={setFilterSkills}
                placeholder="Select skills..."
                maxItems={10}
              />
              <p className="text-xs text-muted-foreground">
                Filter users by their skills
              </p>
            </div>

            {/* Job Titles Filter */}
            <div className="space-y-2">
              <Label>Job Titles</Label>
              <SuggestionInput
                type="job-titles"
                value={filterJobTitles}
                onChange={setFilterJobTitles}
                placeholder="Select job titles..."
                maxItems={10}
              />
              <p className="text-xs text-muted-foreground">
                Filter users by their dream job titles
              </p>
            </div>

            {/* Date Range Filter */}
            <div className="space-y-4">
              <Label>Registration Date Range</Label>
              <div className="space-y-2">
                <div className="space-y-1">
                  <Label
                    htmlFor="dateFrom"
                    className="text-sm text-muted-foreground"
                  >
                    From
                  </Label>
                  <Input
                    id="dateFrom"
                    type="date"
                    value={filterDateFrom}
                    onChange={(e) => setFilterDateFrom(e.target.value)}
                    max={filterDateTo || undefined}
                  />
                </div>
                <div className="space-y-1">
                  <Label
                    htmlFor="dateTo"
                    className="text-sm text-muted-foreground"
                  >
                    To
                  </Label>
                  <Input
                    id="dateTo"
                    type="date"
                    value={filterDateTo}
                    onChange={(e) => setFilterDateTo(e.target.value)}
                    min={filterDateFrom || undefined}
                  />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Filter users by when they registered
              </p>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2 pt-4 border-t">
              <Button
                onClick={handleApplyFilters}
                className="w-full"
                disabled={
                  !hasActiveFilters &&
                  filterSegments.length === 0 &&
                  filterPlaces.length === 0 &&
                  !filterLocation &&
                  filterSkills.length === 0 &&
                  filterJobTitles.length === 0 &&
                  !filterDateFrom &&
                  !filterDateTo
                }
              >
                Apply Filters
              </Button>
              <Button
                onClick={handleClearFilters}
                variant="outline"
                className="w-full"
                disabled={!hasActiveFilters}
              >
                Clear Filters
              </Button>
            </div>

            {/* Active Filters Summary */}
            {hasActiveFilters && (
              <div className="space-y-2 pt-4 border-t">
                <Label className="text-sm font-medium">Active Filters:</Label>
                <div className="space-y-1">
                  {filterSegments.length > 0 && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Status:</span>
                      <span className="font-medium">
                        {filterSegments.length} selected
                      </span>
                    </div>
                  )}
                  {filterPlaces.length > 0 && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Location:</span>
                      <span className="font-medium">
                        {filterPlaces.length} selected
                      </span>
                    </div>
                  )}
                  {filterLocation && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Near:</span>
                        <span className="font-medium truncate ml-2">
                          {filterLocation.formattedAddress}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Radius:</span>
                        <span className="font-medium">
                          {filterRadius / 1000} km
                        </span>
                      </div>
                    </div>
                  )}
                  {filterSkills.length > 0 && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Skills:</span>
                      <span className="font-medium">
                        {filterSkills.length} selected
                      </span>
                    </div>
                  )}
                  {filterJobTitles.length > 0 && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Job Titles:</span>
                      <span className="font-medium">
                        {filterJobTitles.length} selected
                      </span>
                    </div>
                  )}
                  {(filterDateFrom || filterDateTo) && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Date Range:</span>
                      <span className="font-medium">
                        {filterDateFrom &&
                          new Date(filterDateFrom).toLocaleDateString()}
                        {filterDateFrom && filterDateTo && " - "}
                        {filterDateTo &&
                          new Date(filterDateTo).toLocaleDateString()}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete user confirmation */}
      <AlertDialog
        open={!!userToDelete}
        onOpenChange={(open) => {
          if (!open) closeDeleteDialog();
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete{" "}
              {[userToDelete?.firstName, userToDelete?.lastName]
                .filter(Boolean)
                .join(" ") || userToDelete?.email}
              ?
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 text-sm text-muted-foreground">
                <p className="font-medium text-foreground break-all">
                  {userToDelete?.email}
                </p>
                <p>This permanently removes:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>their account, profile and sign-in sessions</li>
                  <li>resumes, cover letters and ATS checks</li>
                  <li>job applications, saved jobs and job invites</li>
                  <li>uploaded files, photos and the intro video</li>
                </ul>
                <p>
                  Payment records are kept for accounting, without their name,
                  email or phone.
                </p>
                <p className="font-medium text-destructive">
                  This can't be undone.
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="space-y-2">
            <Label htmlFor="delete-user-confirm">
              Type <span className="font-mono">{userToDelete?.email}</span> to
              confirm
            </Label>
            <Input
              id="delete-user-confirm"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && deleteConfirmed && !deleting) {
                  e.preventDefault();
                  handleDeleteUser();
                }
              }}
              autoComplete="off"
              spellCheck={false}
              disabled={deleting}
            />
          </div>

          {deleteError && (
            <Alert variant="destructive">
              <AlertDescription>{deleteError}</AlertDescription>
            </Alert>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <Button
              variant="destructive"
              onClick={handleDeleteUser}
              disabled={!deleteConfirmed || deleting}
            >
              {deleting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Deleting…
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete user
                </>
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default UsersPage;

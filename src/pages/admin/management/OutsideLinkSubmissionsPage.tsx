import React, { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Eye,
  Mail,
  Phone,
  Calendar,
  FileText,
  User,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  getOutsideLink,
  getOutsideLinkSubmissions,
  openOutsideLinkSubmissionFile,
} from "@/api/admin";
import type {
  OutsideLink,
  OutsideLinkSubmissionsPage as SubmissionsPageData,
} from "@/types/admin";
import { ResumeViewerModal } from "@/components/admin/ResumeViewerModal";
import {
  ACCOUNT_LABELS,
  OPEN_CV_FAILED,
  submissionAccount,
  submissionCv,
  submissionName,
  withAccountLine,
} from "@/components/admin/outsideLinks/submissionRows";

// Outside link account apply 3.1: who applied (Name), whether they have a
// FitMyJob account, and their CV. An account row's CV opens through the
// audited stream; old rows keep resumeUrl and ResumeViewerModal.

const Dash = () => <span className="text-muted-foreground">—</span>;

const OutsideLinkSubmissionsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [link, setLink] = useState<OutsideLink | null>(null);
  const [data, setData] = useState<SubmissionsPageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [resumeModalOpen, setResumeModalOpen] = useState(false);
  const [selectedResumeUrl, setSelectedResumeUrl] = useState<string | null>(null);
  const [openingCvId, setOpeningCvId] = useState<string | null>(null);

  const fetchLink = useCallback(async () => {
    if (!id) return;
    try {
      const linkData = await getOutsideLink(id);
      setLink(linkData);
    } catch (error) {
      toast.error("Failed to fetch outside link", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }, [id]);

  const fetchSubmissions = useCallback(
    async (page = 1) => {
      if (!id) return;
      try {
        setLoading(true);
        const result = await getOutsideLinkSubmissions(id, page, 20);
        setData(result);
        setCurrentPage(page);
      } catch (error) {
        toast.error("Failed to fetch submissions", {
          description: error instanceof Error ? error.message : "Unknown error",
        });
      } finally {
        setLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    fetchLink();
  }, [fetchLink]);

  useEffect(() => {
    fetchSubmissions(1);
  }, [fetchSubmissions]);

  const handlePageChange = (page: number) => {
    fetchSubmissions(page);
  };

  const handleViewResume = (resumeUrl: string | null) => {
    setSelectedResumeUrl(resumeUrl);
    setResumeModalOpen(true);
  };

  const handleViewCv = async (submissionId: string) => {
    setOpeningCvId(submissionId);
    try {
      await openOutsideLinkSubmissionFile(submissionId);
    } catch (error) {
      console.error("Outside link submissions: open CV failed", error);
      toast.error(OPEN_CV_FAILED);
    } finally {
      setOpeningCvId(null);
    }
  };

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return dateString;
    }
  };

  const countLine = data ? withAccountLine(data.withAccount, data.pagination?.total) : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/admin/management/outside-links")}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-3xl font-sans font-extrabold tracking-tight">
              Submissions
            </h1>
            <p className="text-muted-foreground mt-1">
              {link ? `Viewing submissions for: ${link.title}` : "Loading..."}
            </p>
          </div>
        </div>
      </div>

      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link
          to="/admin/management/outside-links"
          className="hover:text-foreground"
        >
          Outside Links
        </Link>
        <span>/</span>
        <span className="text-foreground">
          {link?.title || "Loading..."} - Submissions
        </span>
      </div>

      {/* Submissions Table */}
      <Card>
        <CardHeader>
          <CardTitle>Submissions</CardTitle>
          <CardDescription>
            View all submissions for this outside link
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8">Loading...</div>
          ) : !data || data.data.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No submissions found
            </div>
          ) : (
            <>
              {countLine && (
                <p className="mb-3 text-sm text-muted-foreground">{countLine}</p>
              )}
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4" />
                          Name
                        </div>
                      </TableHead>
                      <TableHead>
                        <div className="flex items-center gap-2">
                          <Mail className="h-4 w-4" />
                          Email
                        </div>
                      </TableHead>
                      <TableHead>
                        <div className="flex items-center gap-2">
                          <Phone className="h-4 w-4" />
                          Phone
                        </div>
                      </TableHead>
                      <TableHead>
                        <div className="flex items-center gap-2">
                          <UserCheck className="h-4 w-4" />
                          Account
                        </div>
                      </TableHead>
                      <TableHead>
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4" />
                          CV
                        </div>
                      </TableHead>
                      <TableHead>
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4" />
                          Submitted at
                        </div>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.data.map((submission) => {
                      const name = submissionName(submission);
                      const account = submissionAccount(submission);
                      const cv = submissionCv(submission);
                      return (
                        <TableRow key={submission._id}>
                          <TableCell className="font-medium">
                            {name ?? <Dash />}
                          </TableCell>
                          <TableCell>{submission.email}</TableCell>
                          <TableCell>
                            {submission.phone || <Dash />}
                          </TableCell>
                          <TableCell>
                            {account === "verified" ? (
                              <Badge className="border-transparent bg-green-50 text-green-700 hover:bg-green-50">
                                {ACCOUNT_LABELS.verified}
                              </Badge>
                            ) : account === "account" ? (
                              <Badge variant="secondary">
                                {ACCOUNT_LABELS.account}
                              </Badge>
                            ) : (
                              <Dash />
                            )}
                          </TableCell>
                          <TableCell>
                            {cv === "stream" ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleViewCv(submission._id)}
                                disabled={openingCvId === submission._id}
                              >
                                <Eye className="h-4 w-4" />
                                View CV
                              </Button>
                            ) : cv === "viewer" ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleViewResume(submission.resumeUrl)}
                                title="View Resume"
                              >
                                <Eye className="h-4 w-4" />
                                View
                              </Button>
                            ) : (
                              <Dash />
                            )}
                          </TableCell>
                          <TableCell>{formatDate(submission.submittedAt)}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              {data.pagination && data.pagination.totalPages > 1 && (
                <div className="flex items-center justify-between mt-4">
                  <div className="text-sm text-muted-foreground">
                    Page {data.pagination.page} of {data.pagination.totalPages} (
                    {data.pagination.total} total)
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => handlePageChange(data.pagination.page - 1)}
                      disabled={!data.pagination.hasPrevPage}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => handlePageChange(data.pagination.page + 1)}
                      disabled={!data.pagination.hasNextPage}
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

      {/* Resume Viewer Modal */}
      <ResumeViewerModal
        open={resumeModalOpen}
        onOpenChange={setResumeModalOpen}
        resumeUrl={selectedResumeUrl}
        title="Resume"
      />
    </div>
  );
};

export default OutsideLinkSubmissionsPage;

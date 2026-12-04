import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { Search, Loader2, CreditCard, TrendingUp, IndianRupee, Download, Receipt } from "lucide-react";
import { format } from "date-fns";
import { untypedSupabase } from "@/lib/internshipDb";
import { downloadInvoicePdf } from "@/lib/pdfGenerators";
import type { InvoiceRecord } from "@/types/internship";

interface Payment {
  id: string;
  user_id: string;
  amount: number;
  status: string;
  razorpay_payment_id: string | null;
  razorpay_order_id: string | null;
  created_at: string;
  type: "course" | "interview" | "career";
  profile?: { full_name: string; mobile: string | null };
  course?: { title: string };
}

const isPaidStatus = (s: string) => s === "completed" || s === "success" || s === "paid";

const AdminPayments = () => {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  useEffect(() => {
    void fetchPayments();
  }, []);

  const fetchPayments = async () => {
    try {
      const [
        { data: profiles },
        { data: courses },
        { data: coursePayments },
        { data: interviewPayments },
        { data: careerPayments },
        { data: invRows },
      ] = await Promise.all([
        supabase.from("profiles").select("user_id, full_name, mobile"),
        supabase.from("courses").select("id, title"),
        supabase
          .from("course_payments")
          .select("id, user_id, amount, status, razorpay_payment_id, razorpay_order_id, created_at")
          .order("created_at", { ascending: false }),
        supabase
          .from("interview_fee_payments")
          .select("id, user_id, course_id, amount, status, razorpay_payment_id, razorpay_order_id, created_at")
          .order("created_at", { ascending: false }),
        (supabase as any)
          .from("career_fee_payments")
          .select("id, user_id, amount_inr, status, razorpay_payment_id, razorpay_order_id, created_at")
          .order("created_at", { ascending: false }),
        untypedSupabase.from("invoices").select("*").order("issued_at", { ascending: false }),
      ]);

      const formattedCoursePayments: Payment[] = (coursePayments || []).map((p) => ({
        ...p,
        type: "course" as const,
        profile: profiles?.find((pr) => pr.user_id === p.user_id) || undefined,
      }));

      const formattedInterviewPayments: Payment[] = (interviewPayments || []).map((p) => ({
        ...p,
        type: "interview" as const,
        profile: profiles?.find((pr) => pr.user_id === p.user_id) || undefined,
        course: courses?.find((c) => c.id === p.course_id) || undefined,
      }));

      const formattedCareerPayments: Payment[] = (careerPayments || []).map((p: any) => ({
        id: p.id,
        user_id: p.user_id,
        amount: p.amount_inr,
        status: p.status,
        razorpay_payment_id: p.razorpay_payment_id,
        razorpay_order_id: p.razorpay_order_id,
        created_at: p.created_at,
        type: "career" as const,
        profile: profiles?.find((pr) => pr.user_id === p.user_id) || undefined,
      }));

      const allPayments = [
        ...formattedCareerPayments,
        ...formattedCoursePayments,
        ...formattedInterviewPayments,
      ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      setPayments(allPayments);
      setInvoices((invRows || []) as InvoiceRecord[]);
    } catch (error) {
      console.error("Error fetching payments:", error);
    } finally {
      setLoading(false);
    }
  };

  const filteredPayments = payments.filter((payment) => {
    const matchesSearch =
      payment.profile?.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      payment.razorpay_payment_id?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      payment.razorpay_order_id?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = typeFilter === "all" || payment.type === typeFilter;
    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "completed" ? isPaidStatus(payment.status) : payment.status === statusFilter);
    return matchesSearch && matchesType && matchesStatus;
  });

  const totalRevenue = payments.filter((p) => isPaidStatus(p.status)).reduce((sum, p) => sum + p.amount, 0);
  const courseRevenue = payments
    .filter((p) => isPaidStatus(p.status) && p.type === "course")
    .reduce((sum, p) => sum + p.amount, 0);
  const interviewRevenue = payments
    .filter((p) => isPaidStatus(p.status) && (p.type === "interview" || p.type === "career"))
    .reduce((sum, p) => sum + p.amount, 0);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "completed":
      case "success":
      case "paid":
        return <Badge className="bg-green-500 text-white capitalize">Paid</Badge>;
      case "pending":
      case "created":
        return <Badge variant="outline">Pending</Badge>;
      case "failed":
        return <Badge variant="destructive">Failed</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-heading font-bold">Payment &amp; Invoice Management</h2>
        <p className="text-muted-foreground">Track Razorpay transactions and download official fee invoices</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="shadow-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Revenue</CardTitle>
            <div className="p-2 rounded-lg bg-green-500/10"><IndianRupee className="h-5 w-5 text-green-500" /></div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">₹{totalRevenue.toLocaleString("en-IN")}</div>
            <p className="text-xs text-muted-foreground">From all verified payments</p>
          </CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Enrollments &amp; Courses</CardTitle>
            <div className="p-2 rounded-lg bg-blue-500/10"><CreditCard className="h-5 w-5 text-blue-500" /></div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">₹{courseRevenue.toLocaleString("en-IN")}</div>
            <p className="text-xs text-muted-foreground">HR (₹299), Software (₹4,999) &amp; Courses</p>
          </CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Invoices &amp; Assessments</CardTitle>
            <div className="p-2 rounded-lg bg-purple-500/10"><TrendingUp className="h-5 w-5 text-purple-500" /></div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{invoices.length}</div>
            <p className="text-xs text-muted-foreground">Career &amp; Interview fees: ₹{interviewRevenue.toLocaleString("en-IN")}</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="transactions" className="space-y-4">
        <TabsList>
          <TabsTrigger value="transactions">Transactions ({filteredPayments.length})</TabsTrigger>
          <TabsTrigger value="invoices">Invoices ({invoices.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="transactions">
          <Card className="shadow-card">
            <CardHeader>
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <CardTitle className="flex items-center gap-2"><CreditCard className="h-5 w-5" /> All Transactions</CardTitle>
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input placeholder="Search name or payment ID..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-9 w-full sm:w-56" />
                  </div>
                  <Select value={typeFilter} onValueChange={setTypeFilter}>
                    <SelectTrigger className="w-full sm:w-36"><SelectValue placeholder="Type" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Types</SelectItem>
                      <SelectItem value="career">Career Fees</SelectItem>
                      <SelectItem value="course">Enrollments</SelectItem>
                      <SelectItem value="interview">Interview Fees</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-full sm:w-36"><SelectValue placeholder="Status" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="completed">Paid / Completed</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="failed">Failed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-8"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student / Intern</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Order / Payment ID</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredPayments.length === 0 ? (
                        <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No payments found</TableCell></TableRow>
                      ) : (
                        filteredPayments.map((payment) => (
                          <TableRow key={`${payment.type}-${payment.id}`}>
                            <TableCell className="font-medium">{payment.profile?.full_name || "Unknown"}</TableCell>
                            <TableCell>
                              <Badge variant="outline">
                                {payment.type === "career"
                                  ? "Career Fee"
                                  : payment.type === "course"
                                    ? "Enrollment"
                                    : "Interview Fee"}
                              </Badge>
                            </TableCell>
                            <TableCell className="font-medium">₹{payment.amount.toLocaleString("en-IN")}</TableCell>
                            <TableCell className="text-xs font-mono">
                              <div>{payment.razorpay_payment_id || "-"}</div>
                              {payment.razorpay_order_id && <div className="text-muted-foreground">{payment.razorpay_order_id}</div>}
                            </TableCell>
                            <TableCell>{getStatusBadge(payment.status)}</TableCell>
                            <TableCell className="text-xs">{format(new Date(payment.created_at), "MMM d, yyyy h:mm a")}</TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="invoices">
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Receipt className="h-5 w-5" /> Official Invoices</CardTitle>
            </CardHeader>
            <CardContent>
              {invoices.length === 0 ? (
                <p className="text-center py-8 text-muted-foreground text-sm">No invoices generated yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Invoice #</TableHead>
                      <TableHead>Intern Name</TableHead>
                      <TableHead>Program</TableHead>
                      <TableHead>Total</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">PDF</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoices.map((inv) => (
                      <TableRow key={inv.id}>
                        <TableCell className="font-mono text-xs font-semibold">{inv.invoice_number}</TableCell>
                        <TableCell className="text-sm">{inv.billing_details?.name || "-"}</TableCell>
                        <TableCell className="uppercase text-xs">{inv.program_type || "-"}</TableCell>
                        <TableCell className="font-semibold">₹{inv.total_inr.toLocaleString("en-IN")}</TableCell>
                        <TableCell>{getStatusBadge(inv.status)}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              downloadInvoicePdf({
                                invoiceNumber: inv.invoice_number,
                                issuedAt: inv.issued_at,
                                internName: inv.billing_details?.name || "Intern",
                                internEmail: inv.billing_details?.email || "",
                                internMobile: inv.billing_details?.mobile || "",
                                internCode: inv.billing_details?.intern_code || "",
                                programTitle: inv.line_items?.[0]?.description || "Internship Program",
                                amountInr: inv.total_inr,
                                razorpayPaymentId: inv.billing_details?.razorpay_payment_id || null,
                              })
                            }
                          >
                            <Download className="h-4 w-4 mr-1" /> PDF
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AdminPayments;

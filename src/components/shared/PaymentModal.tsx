import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle2, ShieldCheck, Zap } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ensureFreshSession, extractFunctionError } from "@/lib/supabaseFunctions";
import { useToast } from "@/hooks/use-toast";

declare global {
  interface Window {
    Razorpay: any;
  }
}

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  amount: number;
  onSuccess: () => void;
  title?: string;
  description?: string;
  orderPayload?: Record<string, unknown>;
  verifyPayload?: Record<string, unknown>;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
}

const PaymentModal = ({
  isOpen,
  onClose,
  amount,
  onSuccess,
  title = "Complete Payment",
  description = "Secure payment processing",
  orderPayload,
  verifyPayload,
  prefill,
}: PaymentModalProps) => {
  const { toast } = useToast();
  const [processing, setProcessing] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setProcessing(false);
      setSuccess(false);
      setErrorMessage(null);
    }
  }, [isOpen]);

  const loadRazorpayScript = () => {
    if (window.Razorpay) return Promise.resolve(true);
    return new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handlePay = async () => {
    try {
      setProcessing(true);
      setErrorMessage(null);

      const isCareerFee = orderPayload?.purpose === "career_fee";
      await ensureFreshSession(isCareerFee);

      const res = await loadRazorpayScript();
      if (!res) {
        setErrorMessage("Razorpay SDK failed to load. Please check your internet connection.");
        setProcessing(false);
        return;
      }

      const { data: orderData, error: orderError } = await supabase.functions.invoke('create-razorpay-order', {
        body: { amount, ...(orderPayload || {}) },
      });

      if (orderError || !orderData || orderData.error) {
        throw new Error(await extractFunctionError(orderData, orderError, "Failed to create order"));
      }

      const checkoutKey = orderData.key_id || import.meta.env.VITE_RAZORPAY_KEY_ID;
      if (!checkoutKey) {
        throw new Error("Razorpay public Key ID is not configured.");
      }

      onClose();

      const options = {
        key: checkoutKey,
        amount: orderData.amount,
        currency: orderData.currency,
        name: "AADHYRA INNOVATIONS",
        description: title,
        order_id: orderData.id,
        handler: async function (response: any) {
          try {
            await ensureFreshSession(verifyPayload?.purpose === "career_fee" || isCareerFee);
            const { data: verificationData, error: verificationError } = await supabase.functions.invoke('verify-razorpay-payment', {
              body: {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                ...(verifyPayload || {}),
              },
            });

            if (verificationError || !verificationData?.success) {
              throw new Error(await extractFunctionError(verificationData, verificationError, "Payment verification failed"));
            }

            onSuccess();
          } catch (err) {
            console.error("Verification error:", err);
            toast({
              title: "Payment Verification Failed",
              description: err instanceof Error ? err.message : "Payment verification failed. Please contact support.",
              variant: "destructive",
            });
          } finally {
            setProcessing(false);
          }
        },
        prefill: {
          name: prefill?.name || "",
          email: prefill?.email || "",
          contact: prefill?.contact || "",
        },
        theme: {
          color: "#38bdf8",
        },
        modal: {
          ondismiss: function () {
            setProcessing(false);
          },
        },
      };

      const paymentObject = new window.Razorpay(options);

      paymentObject.on('payment.failed', function (response: any) {
        toast({
          title: "Payment Failed",
          description: response?.error?.description || "Transaction was declined or cancelled.",
          variant: "destructive",
        });
        setProcessing(false);
      });

      paymentObject.open();
    } catch (err) {
      console.error(err);
      setErrorMessage(err instanceof Error ? err.message : "Something went wrong initializing the payment.");
      setProcessing(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={() => !processing && !success && onClose()}>
      <DialogContent className="sm:max-w-md bg-card/95 backdrop-blur-xl border-white/10 shadow-2xl overflow-hidden">
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-primary/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-healthcare/20 rounded-full blur-3xl pointer-events-none" />

        <DialogHeader className="relative z-10">
          <DialogTitle className="text-xl font-bold flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-healthcare" />
            {title}
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="relative z-10 mt-4">
          {success ? (
            <div className="flex flex-col items-center justify-center py-8 text-center animate-in fade-in zoom-in duration-300">
              <div className="h-16 w-16 bg-healthcare/10 rounded-full flex items-center justify-center mb-4">
                <CheckCircle2 className="h-8 w-8 text-healthcare" />
              </div>
              <h3 className="text-lg font-bold text-healthcare mb-1">Payment Successful!</h3>
              <p className="text-sm text-muted-foreground">Redirecting...</p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="bg-muted/50 p-6 rounded-xl flex flex-col items-center justify-center border border-border/50">
                <span className="text-sm font-medium text-muted-foreground mb-1">Total Amount Due</span>
                <span className="text-4xl font-bold">₹{amount}</span>
              </div>

              {errorMessage && (
                <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-xs text-destructive">
                  {errorMessage}
                </div>
              )}

              <div className="pt-2">
                <Button
                  onClick={handlePay}
                  className="w-full h-14 text-lg font-bold bg-gradient-to-r from-blue-600 to-primary hover:opacity-90 transition-all shadow-lg hover:shadow-xl hover:-translate-y-0.5 gap-2"
                  disabled={processing}
                >
                  {processing ? (
                    <>
                      <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                      Connecting to Razorpay...
                    </>
                  ) : (
                    <>
                      <Zap className="h-5 w-5" /> Pay Securely
                    </>
                  )}
                </Button>

                <div className="flex flex-col items-center justify-center gap-2 mt-6 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <ShieldCheck className="h-4 w-4 text-green-500" /> 100% Secure Payments by Razorpay
                  </div>
                  <div className="flex gap-2 opacity-60">
                    <span>UPI</span> • <span>Cards</span> • <span>NetBanking</span> • <span>Wallets</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PaymentModal;

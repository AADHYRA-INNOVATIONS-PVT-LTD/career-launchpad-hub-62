import { Check, QrCode } from "lucide-react";
import aadhyraLogo from "@/assets/aadhyra-logo.png";
import {
  resolveCertificateData,
  type CertificateCategory,
  type CertificateParams,
} from "@/lib/certificateTemplate";

interface CertificatePreviewProps {
  params: CertificateParams;
}

/**
 * On-screen preview matching the official Aadhyra Innovations Certificate of Completion PDF layout,
 * dynamically checking Internship / Project / Course from the learner's data.
 */
export const CertificatePreview = ({ params }: CertificatePreviewProps) => {
  const data = resolveCertificateData(params);
  const options: Array<{ key: CertificateCategory; label: string }> = [
    { key: "internship", label: "Internship" },
    { key: "project", label: "Project" },
    { key: "course", label: "Course" },
  ];

  return (
    <div className="relative mx-auto w-full max-w-[820px] overflow-hidden rounded-lg border border-slate-300 bg-[#fbfcfe] p-4 sm:p-6 text-[#0f2747] shadow-md">
      {/* Top-right geometric corner ribbon */}
      <div className="pointer-events-none absolute top-0 right-0 h-24 w-24 overflow-hidden">
        <div className="absolute -top-12 -right-12 h-28 w-28 rotate-45 bg-[#0b3261] border-b-4 border-[#d4a237]" />
      </div>
      {/* Bottom-left geometric corner ribbon */}
      <div className="pointer-events-none absolute bottom-0 left-0 h-24 w-24 overflow-hidden">
        <div className="absolute -bottom-12 -left-12 h-28 w-28 rotate-45 bg-[#0b3261] border-t-4 border-[#d4a237]" />
      </div>

      {/* Gold double/dotted frame */}
      <div className="relative border-2 border-[#d4a237] p-1">
        <div className="border border-dashed border-[#d4a237] px-4 py-6 sm:px-8 sm:py-8">
          <div className="grid grid-cols-12 items-start gap-3">
            {/* Left: Logo + CIN */}
            <div className="col-span-3 flex flex-col items-start">
              <img src={aadhyraLogo} alt="Aadhyra Innovations" className="h-16 w-16 sm:h-20 sm:w-20 object-contain" />
              <p className="mt-2 text-[9px] sm:text-[10px] font-bold text-[#0f2747]">
                CIN: {data.cinNumber}
              </p>
            </div>

            {/* Center: Company Title & Certificate Header */}
            <div className="col-span-6 text-center">
              <h3 className="text-sm sm:text-xl font-bold tracking-wide text-[#0f2747]">
                AADHYRA INNOVATIONS
              </h3>
              <div className="mt-1 flex items-center justify-center gap-2">
                <span className="hidden sm:inline-block h-px w-8 bg-[#0f2747]" />
                <span className="text-[9px] sm:text-[11px] font-semibold tracking-wider text-[#0f2747]">
                  UNIT OF AADHYRA TECH VANTA PVT LTD
                </span>
                <span className="hidden sm:inline-block h-px w-8 bg-[#0f2747]" />
              </div>
              <div className="mt-2 inline-block rounded-full bg-[#0f2747] px-4 py-0.5 text-[9px] sm:text-[10px] font-bold tracking-widest text-[#e5b84b]">
                INNOVATE – INTEGRATE – ELEVATE
              </div>
              <h2 className="mt-3 font-serif text-2xl sm:text-4xl font-bold tracking-wider text-[#0f2747]">
                CERTIFICATE
              </h2>
              <p className="font-serif text-xs sm:text-base tracking-widest text-[#0f2747]">
                OF COMPLETION
              </p>
              <p className="mt-1 font-serif text-xs sm:text-sm text-[#0f2747]">
                This is to certify that
              </p>
            </div>

            {/* Right: QR Verification */}
            <div className="col-span-3 flex flex-col items-center justify-start pt-2">
              <div className="rounded border border-[#0f2747] bg-white p-1.5 shadow-sm">
                <QrCode className="h-12 w-12 sm:h-14 sm:w-14 text-black" />
              </div>
              <span className="mt-1 font-serif text-[10px] italic text-[#0f2747]">
                Verify Certificate
              </span>
            </div>
          </div>

          {/* Recipient Name + Gold Line */}
          <div className="mt-4 text-center">
            <p className="font-serif text-xl sm:text-2xl font-bold text-[#0f2747]">
              {data.holderName}
            </p>
            <div className="mx-auto mt-1.5 h-0.5 w-64 max-w-full bg-[#d4a237]" />
            <p className="mt-2 font-serif text-xs sm:text-sm text-[#c49634]">
              has successfully completed the
            </p>

            {/* Internship / Project / Course Selector Pill */}
            <div className="mx-auto mt-2.5 inline-flex flex-wrap items-center justify-center gap-4 sm:gap-7 rounded-full border border-[#e5b84b] bg-[#fffdf5] px-5 py-1.5">
              {options.map((opt) => {
                const checked = data.checkedCategories.includes(opt.key);
                return (
                  <span key={opt.key} className="inline-flex items-center gap-1.5 font-serif text-xs sm:text-sm italic text-[#0f2747]">
                    <span
                      className={`inline-flex h-4 w-4 items-center justify-center rounded border border-[#0f2747] ${
                        checked ? "bg-[#0f2747] text-white" : "bg-white"
                      }`}
                    >
                      {checked && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                    {opt.label}
                  </span>
                );
              })}
            </div>

            <p className="mt-3 font-serif text-xs sm:text-sm italic text-[#0f2747]">
              During the period from <span className="underline">{data.startDateFormatted}</span> to{" "}
              <span className="underline">{data.endDateFormatted}</span> .
            </p>
            <p className="mt-1 font-serif text-xs sm:text-sm italic text-[#0f2747] max-w-xl mx-auto">
              We appreciate your dedication, hard work and valuable contribution to our team. We wish you all the best for your future endeavours.
            </p>
          </div>

          {/* Footer: Signature, Seal, Certificate ID */}
          <div className="mt-6 grid grid-cols-3 items-end gap-3">
            <div className="text-center">
              <p className="font-serif text-base sm:text-lg italic text-[#254f88]">{data.signatoryName}</p>
              <div className="mx-auto my-1 h-px w-28 bg-[#d4a237]" />
              <p className="text-xs font-bold text-[#0f2747]">{data.signatoryName}</p>
              <p className="text-[11px] text-[#0f2747]">{data.signatoryTitle}</p>
            </div>

            <div className="flex justify-center">
              <div className="h-11 w-11 rounded-full border-2 border-[#ba8a22] bg-gradient-to-br from-[#f6d982] to-[#d4a237] shadow-sm" />
            </div>

            <div className="flex justify-end">
              <div className="rounded-full border border-[#e5b84b] bg-[#fffdf5] px-4 py-1.5 font-serif text-[10px] sm:text-xs italic text-[#0f2747]">
                Certificate ID : <span className="font-semibold not-italic">{data.certificateId}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

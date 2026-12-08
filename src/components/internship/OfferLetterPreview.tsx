import aadhyraOfferLogo from "@/assets/aadhyra-logo-offer.png";
import {
  getOfferLetterClausePages,
  resolveOfferLetterData,
  type OfferLetterParams,
  type OfferTextBlock,
} from "@/lib/offerLetterTemplate";

interface OfferLetterPreviewProps {
  params: OfferLetterParams;
}

const renderBlock = (block: OfferTextBlock, idx: number) => {
  const marginTop = block.spaceBefore ? `${Math.round(block.spaceBefore * 3)}px` : undefined;

  if (block.kind === "heading") {
    return (
      <p key={idx} style={{ marginTop }} className="font-bold text-black leading-snug">
        {block.text}
      </p>
    );
  }

  if (block.kind === "bullet") {
    return (
      <div
        key={idx}
        style={{ marginTop, paddingLeft: `${(block.indent ?? 0) * 3}px` }}
        className="flex items-start gap-2 text-black leading-relaxed"
      >
        <span className="shrink-0">{block.prefix === "-" ? "•" : block.prefix}</span>
        <span>{block.text}</span>
      </div>
    );
  }

  return (
    <p
      key={idx}
      style={{ marginTop, paddingLeft: block.indent ? `${block.indent * 3}px` : undefined }}
      className={`${block.bold ? "font-bold" : "font-normal"} text-black leading-relaxed`}
    >
      {block.text}
    </p>
  );
};

/**
 * Renders an on-screen 4-page preview matching the exact official Aadhyra Innovations
 * Internship Offer Letter PDF layout populated with the intern's enrollment data.
 */
export const OfferLetterPreview = ({ params }: OfferLetterPreviewProps) => {
  const data = resolveOfferLetterData(params);
  const [page2, page3, page4] = getOfferLetterClausePages(data);

  return (
    <div className="space-y-6 text-left">
      {/* Page 1 */}
      <div className="mx-auto max-w-[760px] bg-white text-black shadow-md border border-slate-300 p-4 sm:p-6">
        <div className="border border-black px-6 py-8 sm:px-10 sm:py-10 min-h-[720px] flex flex-col">
          <div className="flex flex-col items-center text-center">
            <img
              src={aadhyraOfferLogo}
              alt="Aadhyra Innovations"
              className="h-28 w-28 sm:h-32 sm:w-32 object-contain mb-3"
            />
            <h3 className="text-lg sm:text-xl font-bold tracking-wide text-[#1D66C1]">
              {data.companyShortName}
            </h3>
            <p className="text-xs sm:text-sm font-bold tracking-wide text-[#1D66C1] mt-0.5">
              {data.companyUnitLine}
            </p>
            <p className="text-xs sm:text-sm text-[#EA762A] mt-1">
              Email: {data.companyEmail} | Contact: {data.companyPhone}
            </p>
            <div className="w-full border-t-2 border-black my-4" />
            <h4 className="text-sm sm:text-base font-bold uppercase tracking-wide text-black">
              INTERNSHIP OFFER LETTER
            </h4>
          </div>

          <div className="mt-5 space-y-1 text-xs sm:text-sm">
            <p className="font-bold">{data.companyShortName}</p>
            <p className="font-bold text-[11px] sm:text-xs">{data.companyUnitLine}</p>
            <p className="font-bold pt-0.5">OFFER LETTER</p>
          </div>

          <div className="mt-4 space-y-2 text-xs sm:text-sm leading-relaxed">
            <p>Name: {data.internName}</p>
            <p>Employee ID: {data.employeeId}</p>
            <p>Email Address: {data.email}</p>
            <p>Phone Number: {data.phoneNumber}</p>
            <p className="break-words">Address: {data.address}</p>
          </div>

          <div className="mt-6 space-y-2 text-xs sm:text-sm leading-relaxed">
            <p>Dear {data.internName},</p>
            <p>
              I am pleased to offer employment on behalf of {data.companyLegalName}
              <br />
              on the following terms and conditions. Please read this letter carefully.
            </p>
            <p className="pt-1">Designation: {data.designation}</p>
            <p className="pt-3">Date of Joining: {data.dateOfJoining}</p>
            <p>Location: {data.location}</p>
          </div>
        </div>
      </div>

      {/* Pages 2, 3, and 4 */}
      {[page2, page3, page4].map((blocks, pageIdx) => (
        <div
          key={pageIdx}
          className="mx-auto max-w-[760px] bg-white text-black shadow-md border border-slate-300 p-4 sm:p-6"
        >
          <div className="border border-black px-6 py-8 sm:px-10 sm:py-10 min-h-[720px] text-xs sm:text-sm">
            {blocks.map(renderBlock)}
          </div>
        </div>
      ))}
    </div>
  );
};

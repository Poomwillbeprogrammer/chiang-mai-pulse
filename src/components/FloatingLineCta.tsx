"use client";

import { useState } from "react";
import { useLanguage } from "@/lib/i18n";

const LINE_OA_URL =
  process.env.NEXT_PUBLIC_LINE_OA_URL?.trim() || "https://line.me/R/ti/p/@303ehtcz";

export function FloatingLineCta() {
  const { isEn } = useLanguage();
  const [calloutHidden, setCalloutHidden] = useState(false);

  const labelText = isEn ? "Chat for Hidden Gems on LINE OA" : "แชทหาพิกัดลับผ่าน LINE OA";

  return (
    <div
      className="floating-line-wrap"
      aria-label={isEn ? "LINE Official Account shortcut" : "ทางลัดเข้าสู่ LINE Official Account"}
    >
      <a
        href={LINE_OA_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="floating-line-btn"
        aria-label={labelText}
        title={isEn ? "Open LINE OA" : "เปิด LINE OA"}
      >
        <svg
          width="28"
          height="28"
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M18 5C10.268 5 4 10.09 4 16.364c0 5.616 4.985 10.32 11.716 11.212.456.098 1.077.302 1.234.693.141.354.092.908.045 1.266l-.199 1.199c-.061.354-.281 1.384 1.213.755 1.494-.63 8.062-4.747 10.998-8.126C31.028 21.14 32 18.876 32 16.364 32 10.09 25.732 5 18 5z"
            fill="#FFFFFF"
          />
          <text
            x="18"
            y="19.5"
            textAnchor="middle"
            fill="#06C755"
            fontSize="8.6"
            fontWeight="800"
            fontFamily="system-ui, -apple-system, sans-serif"
            letterSpacing="0.3"
          >
            LINE
          </text>
        </svg>
      </a>

      {!calloutHidden && (
        <div className="floating-line-callout">
          <span className="floating-line-pointer" aria-hidden="true" />
          <a
            href={LINE_OA_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="floating-line-callout-link"
          >
            {labelText}
          </a>
          <button
            type="button"
            className="floating-line-close"
            onClick={() => setCalloutHidden(true)}
            aria-label={isEn ? "Hide LINE OA tip" : "ซ่อนข้อความ LINE OA"}
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}

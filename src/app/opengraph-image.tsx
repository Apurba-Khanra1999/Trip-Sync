import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "TripSync — Plan Together. Travel Together. Split Smarter.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(135deg, #F8FAFC 0%, #EEF2FF 55%, #E0E7FF 100%)",
          padding: "72px",
          fontFamily: "system-ui, sans-serif",
          color: "#0F172A",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "64px",
              height: "64px",
              borderRadius: "18px",
              background: "#4F46E5",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#FFFFFF",
              fontSize: "34px",
              fontWeight: 800,
            }}
          >
            T
          </div>
          <div style={{ fontSize: "36px", fontWeight: 800, letterSpacing: "-0.03em" }}>
            TripSync
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "920px" }}>
          <div
            style={{
              fontSize: "64px",
              fontWeight: 800,
              lineHeight: 1.05,
              letterSpacing: "-0.04em",
            }}
          >
            Plan Together. Travel Together.{" "}
            <span style={{ color: "#4F46E5" }}>Split Smarter.</span>
          </div>
          <div style={{ fontSize: "26px", color: "#475569", lineHeight: 1.4 }}>
            Day-wise itineraries, 4-way bill splitting, group polls, real-time chat, emergency vault, and smart settlements in one app.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: "22px",
            color: "#334155",
          }}
        >
          <div style={{ display: "flex", gap: "28px" }}>
            <span>Exact Accounting</span>
            <span>•</span>
            <span>Installable Mobile PWA</span>
            <span>•</span>
            <span>Free to Start</span>
          </div>
          <div style={{ color: "#4F46E5", fontWeight: 700 }}>
            tripsyncpro.vercel.app
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}

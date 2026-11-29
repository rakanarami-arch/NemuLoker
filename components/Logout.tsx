"use client";
export default function Logout() {
  return (
    <button
      className="secondary"
      onClick={async () => {
        if (
          (
            await fetch("/api/auth/sign-out", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: "{}",
            })
          ).ok
        )
          location.reload();
      }}
    >
      Keluar
    </button>
  );
}

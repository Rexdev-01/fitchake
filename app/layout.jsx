import "./globals.css";

export const metadata = {
  title: "FitCheck",
  description: "Get a score and a one-line take on your outfit.",
};

export const viewport = {
  themeColor: "#211e1a",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

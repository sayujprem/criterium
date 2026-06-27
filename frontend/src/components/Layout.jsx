import { Link } from "react-router-dom";

export default function Layout({ children, maxWidth = "max-w-2xl" }) {
  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-gray-100">
        <div className="max-w-2xl mx-auto px-6 py-4">
          <Link to="/" className="text-sm font-semibold tracking-widest text-gray-900 uppercase no-underline">
            Criterium
          </Link>
        </div>
      </header>
      <main className={`${maxWidth} mx-auto px-6 py-12`}>
        {children}
      </main>
    </div>
  );
}

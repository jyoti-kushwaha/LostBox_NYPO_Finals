import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 pt-24 text-center">
      <p className="font-wide text-7xl font-extrabold text-line-strong">404</p>
      <h1 className="mt-4 text-2xl font-semibold">This page went missing</h1>
      <p className="mt-2 text-ink-2">
        The post may have been removed, or this conversation belongs to someone else.
      </p>
      <Link href="/" className="btn btn-ink mt-6">
        Back to the board
      </Link>
    </div>
  );
}

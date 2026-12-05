import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PostForm } from "@/components/post-form";
import { loginHref } from "@/lib/redirect";
import { getViewer } from "@/lib/session";
import { lastAddressFor, recentAddresses } from "@/lib/store";

export const metadata: Metadata = { title: "Post an item" };

export default async function PostPage({ searchParams }: PageProps<"/post">) {
  const { type } = await searchParams;
  const viewer = await getViewer();
  if (!viewer) redirect(loginHref(type === "found" || type === "lost" ? `/post?type=${type}` : "/post"));
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 sm:pt-10">
      <h1 className="font-wide animate-rise text-3xl font-extrabold tracking-tight sm:text-4xl">
        Post an item
      </h1>
      <p className="animate-rise mt-2 max-w-2xl text-ink-2" style={{ animationDelay: "80ms" }}>
        Takes about a minute. As you type, we check the board for anything that looks the same.
      </p>
      <PostForm
        initialKind={type === "found" ? "found" : "lost"}
        viewerName={viewer.name}
        defaultAddress={lastAddressFor(viewer.id) ?? ""}
        knownAddresses={recentAddresses()}
      />
    </div>
  );
}

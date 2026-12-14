import { permanentRedirect } from "next/navigation";

export default function MangaIndexPage() {
  permanentRedirect("/manga/trending");
}

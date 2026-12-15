import { characterHref, staffHref } from "@/lib/routes";

import { MediaCard } from "../shared/media-card";
import { SearchPersonRow, SearchStudioRow, SearchUserRow } from "./global-search";

import type {
  AdvancedMediaSearch,
  AdvancedPeopleSearch,
  AdvancedSearchResult,
  AdvancedStudioSearch,
  AdvancedUserSearch,
} from "@/features/anime/types/anime";

export function Results({ result }: { result: AdvancedSearchResult }) {
  switch (result.type) {
    case "users":
      return <UserResults result={result} />;
    case "studios":
      return <StudioResults result={result} />;
    case "characters":
    case "staff":
      return <PeopleResults result={result} />;
    case "anime":
    case "manga":
      return <MediaResults result={result} />;
  }
}

export function resultCount(result: AdvancedSearchResult): number {
  switch (result.type) {
    case "users":
      return result.users.length;
    case "studios":
      return result.studios.length;
    case "characters":
    case "staff":
      return result.people.length;
    default:
      return result.media.length;
  }
}

export function StudioResults({ result }: { result: AdvancedStudioSearch }) {
  return (
    <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
      {result.studios.map((studio) => (
        <SearchStudioRow key={studio.id} studio={studio} />
      ))}
    </div>
  );
}

export function PeopleResults({ result }: { result: AdvancedPeopleSearch }) {
  return (
    <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
      {result.people.map((person) => (
        <SearchPersonRow
          key={person.id}
          person={person}
          href={
            result.type === "characters"
              ? characterHref(person.id, person.name.full)
              : staffHref(person.id, person.name.full)
          }
          transitionName={`${result.type === "characters" ? "character" : "staff"}-image-${person.id}`}
        />
      ))}
    </div>
  );
}

export function MediaResults({ result }: { result: AdvancedMediaSearch }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      {result.media.map((media, index) => (
        <MediaCard key={media.id} media={media} viewTransition priority={index < 5} />
      ))}
    </div>
  );
}

export function UserResults({ result }: { result: AdvancedUserSearch }) {
  return (
    <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
      {result.users.map((user) => (
        <SearchUserRow key={user.id} user={user} />
      ))}
    </div>
  );
}

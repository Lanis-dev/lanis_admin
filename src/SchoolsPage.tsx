import { useEffect, useState } from "react";
import {
  getSchoolDirectory,
  getSchoolProfile,
  SchoolMap,
  SchoolProfile,
  SchoolUsage,
} from "./api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function SchoolIdentity({ schoolId }: { schoolId: string }) {
  const [profile, setProfile] = useState<SchoolProfile | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setProfile(null);
    setError("");
    void getSchoolProfile(schoolId, controller.signal)
      .then((data) => !controller.signal.aborted && setProfile(data.school))
      .catch((reason) => {
        if (!controller.signal.aborted) setError(String(reason));
      });
    return () => controller.abort();
  }, [schoolId]);
  if (error)
    return (
      <p role="alert" className="text-sm text-red-600">
        SPH-Profil: {error}
      </p>
    );
  if (!profile)
    return <p className="text-sm text-surface-500">SPH-Profil laden …</p>;
  return (
    <Card>
      <CardContent className="flex flex-wrap items-center gap-5 p-5">
        {profile.assets.logo && (
          <img
            src={profile.assets.logo}
            alt={profile.short_name || profile.name}
            className="h-16 w-20 object-contain"
          />
        )}
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{profile.short_name || profile.name}</p>
          <p className="text-sm text-surface-500">{profile.city}</p>
        </div>
        <div className="flex gap-2">
          {Object.entries(profile.palette)
            .filter(([, color]) => color)
            .map(([key, color]) => (
              <span
                key={key}
                title={`${key}: ${color}`}
                className="h-7 w-7 rounded border"
                style={{ backgroundColor: color! }}
              />
            ))}
        </div>
        <a
          className="text-sm text-primary-700 hover:underline dark:text-primary-300"
          href={`https://login.schulportal.hessen.de/?i=${encodeURIComponent(schoolId)}`}
          target="_blank"
          rel="noreferrer"
        >
          Schulportal ↗
        </a>
        <a
          className="text-sm text-primary-700 hover:underline dark:text-primary-300"
          href={`https://lanis.arg-server.de/schule/${encodeURIComponent(schoolId)}`}
          target="_blank"
          rel="noreferrer"
        >
          Schulseite ↗
        </a>
      </CardContent>
    </Card>
  );
}

type DirectorySchool = { school_id: string; name: string; city: string };
type Sort =
  "name" | "known_users" | "active_users_24h" | "active_users_7d" | "logins";
export function SchoolsPage({
  schoolMap,
  loading,
  error,
  onSchool,
}: {
  schoolMap: SchoolMap | null;
  loading: boolean;
  error: string;
  onSchool: (id: string) => void;
}) {
  const [directory, setDirectory] = useState<DirectorySchool[]>([]);
  const [directoryLoading, setDirectoryLoading] = useState(true);
  const [directoryError, setDirectoryError] = useState("");
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState("used");
  const [sort, setSort] = useState<Sort>("known_users");
  const [descending, setDescending] = useState(true);
  const [page, setPage] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void getSchoolDirectory(controller.signal)
      .then((data) => {
        setDirectory(data.schools);
        setDirectoryLoading(false);
      })
      .catch((reason) => {
        if (!controller.signal.aborted) {
          setDirectoryError(String(reason));
          setDirectoryLoading(false);
        }
      });
    return () => controller.abort();
  }, []);
  const usage = new Map(
    (schoolMap?.schools || []).map((school) => [school.school_id, school]),
  );
  const all: SchoolUsage[] = directory.map(
    (school) =>
      usage.get(school.school_id) || {
        ...school,
        location: school.city,
        district: "",
        latitude: null,
        longitude: null,
        coordinate_source: null,
        known_users: 0,
        active_users_24h: 0,
        active_users_7d: 0,
        active_users_range: 0,
        logins: 0,
      },
  );
  for (const school of usage.values())
    if (!all.some((item) => item.school_id === school.school_id))
      all.push(school);
  const schools = all.filter(
    (school) =>
      (scope === "all" ||
        (scope === "active"
          ? school.active_users_7d > 0
          : school.known_users > 0)) &&
      `${school.name} ${school.location} ${school.district} ${school.school_id}`
        .toLocaleLowerCase("de")
        .includes(query.toLocaleLowerCase("de")),
  );
  schools.sort(
    (a, b) =>
      (typeof a[sort] === "string"
        ? String(a[sort]).localeCompare(String(b[sort]), "de")
        : Number(a[sort]) - Number(b[sort])) * (descending ? -1 : 1) ||
      a.school_id.localeCompare(b.school_id),
  );
  const pages = Math.max(1, Math.ceil(schools.length / 50));
  const currentPage = Math.min(page, pages - 1);
  function changeSort(key: Sort) {
    setDescending(key === sort ? !descending : key !== "name");
    setSort(key);
    setPage(0);
  }
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">Schulen</h1>
      {(error || directoryError) && (
        <p role="alert" className="text-sm text-red-600">
          {error || directoryError}
        </p>
      )}
      <Card>
        <CardHeader className="gap-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">
              {schools.length} Schulen
            </CardTitle>
            <span className="text-xs text-surface-500">
              {schoolMap?.summary.known_users ?? "—"} Konten ·{" "}
              {schoolMap?.summary.active_users_7d ?? "—"} aktiv (7 Tage)
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Input
              aria-label="Schulen durchsuchen"
              className="sm:max-w-sm"
              placeholder="Schule, Ort, Bezirk, ID …"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
            />
            <Select
              aria-label="Schulauswahl"
              className="sm:w-52"
              value={scope}
              onChange={(e) => {
                setScope(e.target.value);
                setPage(0);
              }}
            >
              <option value="used">Mit LANIS-Konten</option>
              <option value="active">Aktiv (7 Tage)</option>
              <option value="all">Alle SPH-Schulen</option>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading || (scope === "all" && directoryLoading) ? (
            <p className="p-8 text-sm text-surface-500">Laden …</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  {(
                    [
                      ["name", "Schule"],
                      ["known_users", "Konten"],
                      ["active_users_24h", "Aktiv (24h)"],
                      ["active_users_7d", "Aktiv (7 Tage)"],
                      ["logins", "Logins · gesamt"],
                    ] as const
                  ).map(([key, label]) => (
                    <TableHead
                      key={key}
                      aria-sort={
                        sort === key
                          ? descending
                            ? "descending"
                            : "ascending"
                          : "none"
                      }
                    >
                      <button
                        className="whitespace-nowrap py-2"
                        onClick={() => changeSort(key)}
                      >
                        {label}
                        {sort === key ? (descending ? " ↓" : " ↑") : ""}
                      </button>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {schools
                  .slice(currentPage * 50, currentPage * 50 + 50)
                  .map((school) => (
                    <TableRow key={school.school_id}>
                      <TableCell>
                        <button
                          className="text-left hover:text-primary-600"
                          onClick={() => onSchool(school.school_id)}
                        >
                          <strong className="block text-sm font-medium">
                            {school.name}
                          </strong>
                          <span className="text-xs text-surface-500">
                            {school.location} · {school.school_id}
                          </span>
                        </button>
                      </TableCell>
                      <TableCell className="font-mono">
                        {school.known_users}
                      </TableCell>
                      <TableCell className="font-mono">
                        {school.active_users_24h}
                      </TableCell>
                      <TableCell className="font-mono">
                        {school.active_users_7d}
                      </TableCell>
                      <TableCell className="font-mono">
                        {school.logins}
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          )}
          {!loading && !schools.length && (
            <p className="p-8 text-sm text-surface-500">Keine Schulen</p>
          )}
          <div className="flex items-center justify-between border-t p-3 text-xs text-surface-500">
            <span>
              {currentPage + 1} / {pages}
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={!currentPage}
                onClick={() => setPage(currentPage - 1)}
              >
                Zurück
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={currentPage + 1 >= pages}
                onClick={() => setPage(currentPage + 1)}
              >
                Weiter
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

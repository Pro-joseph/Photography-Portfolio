"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ChevronDown, Plus, Trash2, Upload, X } from "lucide-react";
import { useState } from "react";
import {
  DEFAULT_SITE_CONTENT,
  siteContentSchema,
  type JournalPrinciple,
  type SiteContent,
} from "@/lib/site-content";
import {
  MAX_SITE_IMAGE_BYTES,
  MAX_SITE_UPLOAD_BYTES,
  WEBP_QUALITY,
} from "@/lib/image-optimization-options";
import { optimizeImage } from "@/lib/optimize-image";

type Props = {
  initialContent: SiteContent;
  initialImageUrls: Record<string, string>;
  contentDatabaseReady: boolean;
};

type ContentSection = {
  id: string;
  label: string;
  group: "Site Chrome" | "Pages" | "Components";
  path: string[];
};

type ContentMessage = { error: boolean; text: string };
type PrincipleOption = Pick<JournalPrinciple, "id" | "title">;

function JournalStoryImageField({
  path,
  value,
  previewUrl,
  disabled,
  onChange,
  onImageUploaded,
}: {
  path: string[];
  value: string;
  previewUrl?: string;
  disabled: boolean;
  onChange: (path: string[], nextValue: unknown) => void;
  onImageUploaded: (path: string, url: string) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function uploadImage(file: File) {
    if (file.size === 0 || file.size > MAX_SITE_IMAGE_BYTES) {
      setError("Choose a JPEG, PNG, WebP or AVIF image no larger than 100 MB.");
      return;
    }

    setUploading(true);
    setError("");
    try {
      const optimized = await optimizeImage(
        file,
        () => {},
        WEBP_QUALITY,
        MAX_SITE_UPLOAD_BYTES,
      );
      if (optimized.size > MAX_SITE_UPLOAD_BYTES) {
        throw new Error("This photograph could not be reduced enough to upload.");
      }
      const formData = new FormData();
      formData.append("file", optimized, `${file.name.replace(/\.[^.]+$/, "")}.webp`);
      formData.append("purpose", path[2] === "principles" ? "principles" : "stories");
      const response = await fetch("/api/admin/site-content/images", {
        method: "POST",
        body: formData,
      });
      const result = (await response.json().catch(() => ({}))) as {
        error?: string;
        path?: string;
        url?: string;
      };
      if (!response.ok || !result.path || !result.url) {
        throw new Error(result.error ?? "Could not upload this journal photograph.");
      }
      onChange(path, result.path);
      onImageUploaded(result.path, result.url);
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Could not upload this journal photograph.",
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="studio-field is-full content-story-image-field">
      <label>{path[2] === "principles" ? "Principle cover" : "Story photograph"}</label>
      <div className="content-story-image-row">
        {previewUrl ? (
          <Image
            alt=""
            className="content-story-image-preview"
            height={160}
            src={previewUrl}
            width={240}
          />
        ) : (
          <div className="content-story-image-placeholder">
            {path[2] === "principles"
              ? "No custom cover uploaded"
              : "No photograph uploaded"}
          </div>
        )}
        <div className="content-story-image-controls">
          <label className="studio-btn studio-btn-secondary studio-btn-sm studio-file-btn">
            <Upload aria-hidden="true" size={13} />
            {uploading ? "Uploading…" : value ? "Replace photograph" : "Choose photograph"}
            <input
              accept="image/jpeg,image/png,image/webp,image/avif"
              disabled={disabled || uploading}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (file) void uploadImage(file);
              }}
              type="file"
            />
          </label>
          <small>
            {path[2] === "principles"
              ? "Optimized to WebP on upload."
              : "Individual photograph displayed inside this principle story."}
          </small>
        </div>
      </div>
      {error ? (
        <p className="studio-field-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const sections: ContentSection[] = [
  { id: "identity", label: "Identity", group: "Site Chrome", path: ["identity"] },
  { id: "navigation", label: "Header menu", group: "Site Chrome", path: ["navigation"] },
  { id: "footer", label: "Footer", group: "Site Chrome", path: ["footer"] },
  { id: "visibility", label: "Visibility", group: "Site Chrome", path: ["visibility"] },
  { id: "home", label: "Homepage", group: "Pages", path: ["pages", "home"] },
  { id: "about", label: "About", group: "Pages", path: ["pages", "about"] },
  { id: "services", label: "Services", group: "Pages", path: ["pages", "services"] },
  { id: "journal", label: "Journal", group: "Pages", path: ["pages", "journal"] },
  { id: "portfolio", label: "Portfolio", group: "Pages", path: ["pages", "portfolio"] },
  { id: "project", label: "Gallery stories", group: "Pages", path: ["pages", "project"] },
  { id: "contact", label: "Contact", group: "Pages", path: ["pages", "contact"] },
  { id: "privacy", label: "Privacy", group: "Pages", path: ["pages", "privacy"] },
  { id: "viewer", label: "Photo viewer", group: "Components", path: ["viewer"] },
];

const sectionGroups: ContentSection["group"][] = ["Site Chrome", "Pages", "Components"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function readPath(value: unknown, path: string[]) {
  let current = value;
  for (const key of path) {
    if (Array.isArray(current)) current = current[Number(key)];
    else if (isRecord(current)) current = current[key];
    else return undefined;
  }
  return current;
}

function updatePath(value: unknown, path: string[], nextValue: unknown): unknown {
  if (path.length === 0) return nextValue;
  const [key, ...remaining] = path;
  if (Array.isArray(value)) {
    const index = Number(key);
    if (!Number.isInteger(index) || index < 0 || index >= value.length) return value;
    const next = [...value];
    next[index] = updatePath(value[index], remaining, nextValue);
    return next;
  }
  if (isRecord(value) && key) {
    return { ...value, [key]: updatePath(value[key], remaining, nextValue) };
  }
  return value;
}

function humanize(value: string) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
    .replace(/^./, (letter) => letter.toUpperCase());
}

function isLongText(key: string, value: string) {
  return (
    value.length > 110 ||
    /(body|description|intro|paragraph|placeholder|message|statement|text)$/i.test(key)
  );
}

function itemSummaryTitle(item: unknown, fallback: string): string {
  if (!isRecord(item)) return fallback;
  for (const key of ["title", "label", "name", "heading", "eyebrow", "value"]) {
    const candidate = item[key];
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim();
    }
  }
  return fallback;
}

function EditorField({
  fieldKey,
  path,
  value,
  onChange,
  imageUrls,
  onImageUploaded,
  databaseReady,
  principles,
  journalStories,
  depth = 0,
}: {
  fieldKey: string;
  path: string[];
  value: unknown;
  onChange: (path: string[], nextValue: unknown) => void;
  imageUrls: Record<string, string>;
  onImageUploaded: (path: string, url: string) => void;
  databaseReady: boolean;
  principles: PrincipleOption[];
  journalStories: Array<{ principleId: string }>;
  depth?: number;
}) {
  const isPrincipleRecord =
    path[0] === "pages" && path[1] === "journal" && path[2] === "principles";
  if (isPrincipleRecord && (fieldKey === "id" || fieldKey === "fallbackImageId")) return null;

  const isJournalStoryRecord =
    path[0] === "pages" &&
    path[1] === "journal" &&
    path[2] === "stories" &&
    path.length === 4 &&
    isRecord(value);
  if (isJournalStoryRecord) {
    return (
      <div className="content-root-stack">
        <EditorField
          databaseReady={databaseReady}
          depth={depth + 1}
          fieldKey="principleId"
          imageUrls={imageUrls}
          journalStories={journalStories}
          onChange={onChange}
          onImageUploaded={onImageUploaded}
          path={[...path, "principleId"]}
          principles={principles}
          value={value.principleId}
        />
        <EditorField
          databaseReady={databaseReady}
          depth={depth + 1}
          fieldKey="imagePath"
          imageUrls={imageUrls}
          journalStories={journalStories}
          onChange={onChange}
          onImageUploaded={onImageUploaded}
          path={[...path, "imagePath"]}
          principles={principles}
          value={value.imagePath}
        />
      </div>
    );
  }

  if (
    fieldKey === "imagePath" &&
    typeof value === "string" &&
    path[0] === "pages" &&
    path[1] === "journal" &&
    (path[2] === "stories" || path[2] === "principles")
  ) {
    return (
      <JournalStoryImageField
        disabled={!databaseReady}
        onChange={onChange}
        onImageUploaded={onImageUploaded}
        path={path}
        previewUrl={imageUrls[value]}
        value={value}
      />
    );
  }

  if (fieldKey === "principleId" && typeof value === "string") {
    if (path[0] === "pages" && path[1] === "journal" && path[2] === "stories") {
      return (
        <div className="studio-field">
          <label>Principle</label>
          <select onChange={(event) => onChange(path, event.target.value)} value={value}>
            {principles.map((principle) => (
              <option key={principle.id} value={principle.id}>
                {principle.title}
              </option>
            ))}
          </select>
        </div>
      );
    }
    return (
      <div className="content-fixed-field">
        <span>Image slot</span>
        <code>{humanize(value)}</code>
      </div>
    );
  }

  if (fieldKey === "imageId" && typeof value === "string") {
    return (
      <div className="content-fixed-field">
        <span>Image slot</span>
        <code>{humanize(value)}</code>
      </div>
    );
  }

  if (typeof value === "boolean") {
    return (
      <label className="studio-toggle content-visibility-toggle">
        <input
          checked={value}
          onChange={(event) => onChange(path, event.target.checked)}
          type="checkbox"
        />
        <span>{humanize(fieldKey)} visible</span>
      </label>
    );
  }

  if (typeof value === "string") {
    const isHref = fieldKey === "href" || fieldKey.endsWith("Href") || fieldKey.endsWith("Url");
    const useTextarea = !isHref && isLongText(fieldKey, value);
    const label = fieldKey === "href" ? "Destination" : humanize(fieldKey);
    return (
      <div className={`studio-field${useTextarea ? " is-full" : ""}`}>
        <label>{label}</label>
        {useTextarea ? (
          <textarea
            onChange={(event) => onChange(path, event.target.value)}
            rows={Math.min(7, Math.max(3, Math.ceil(value.length / 90)))}
            value={value}
          />
        ) : (
          <input
            onChange={(event) => onChange(path, event.target.value)}
            placeholder={isHref ? "/contact or https://example.com" : undefined}
            type="text"
            value={value}
          />
        )}
        {isHref ? (
          <small>Use an internal path, #anchor, https://, mailto:, or tel: link.</small>
        ) : null}
        {fieldKey === "email" ? (
          <small>
            Controls public mail links; enquiry delivery still uses the CONTACT_EMAIL environment
            variable.
          </small>
        ) : null}
      </div>
    );
  }

  if (Array.isArray(value)) {
    const canManageLinks = fieldKey === "links";
    const canManageStories = path.join(".") === "pages.journal.stories";
    const isPrinciples = path.join(".") === "pages.journal.principles";
    const canManageArray = canManageLinks || canManageStories || isPrinciples;
    const maxLinks = path[0] === "navigation" ? 10 : 12;
    const itemCountLabel = canManageStories
      ? `${value.length} ${value.length === 1 ? "image" : "images"}`
      : `${value.length} ${value.length === 1 ? "item" : "items"}`;

    return (
      <div className="content-section-block is-full">
        <div className="content-array-header">
          <h4>{canManageStories ? "Photographs" : humanize(fieldKey)}</h4>
          <span>{itemCountLabel}</span>
        </div>

        <div className="content-array-list">
          {value.map((item, index) => {
            const itemPath = [...path, String(index)];
            const title = canManageStories
              ? "Photograph"
              : itemSummaryTitle(item, `Item ${index + 1}`);
            const lockedPrinciple =
              isPrinciples &&
              journalStories.some((story) => isRecord(item) && story.principleId === item.id);

            return (
              <details
                className="content-array-card"
                key={`${path.join(".")}-${index}`}
                open={value.length <= 3}
              >
                <summary className="content-array-summary">
                  <span className="content-array-index">{String(index + 1).padStart(2, "0")}</span>
                  <span className="content-array-title">{title}</span>
                  <ChevronDown aria-hidden="true" className="content-array-chevron" size={16} />
                </summary>

                <div className="content-array-body">
                  <EditorField
                    databaseReady={databaseReady}
                    depth={depth + 1}
                    fieldKey={`item ${index + 1}`}
                    imageUrls={imageUrls}
                    journalStories={journalStories}
                    onChange={onChange}
                    onImageUploaded={onImageUploaded}
                    path={itemPath}
                    principles={principles}
                    value={item}
                  />

                  {canManageArray ? (
                    <div className="content-array-actions">
                      <button
                        className="studio-btn studio-btn-ghost studio-btn-sm"
                        disabled={index === 0}
                        onClick={() => {
                          const next = [...value];
                          [next[index - 1], next[index]] = [next[index], next[index - 1]];
                          onChange(path, next);
                        }}
                        type="button"
                      >
                        <ArrowUp aria-hidden="true" size={13} />
                        Up
                      </button>
                      <button
                        className="studio-btn studio-btn-ghost studio-btn-sm"
                        disabled={index === value.length - 1}
                        onClick={() => {
                          const next = [...value];
                          [next[index + 1], next[index]] = [next[index], next[index + 1]];
                          onChange(path, next);
                        }}
                        type="button"
                      >
                        <ArrowDown aria-hidden="true" size={13} />
                        Down
                      </button>
                      <button
                        className="studio-btn studio-btn-ghost studio-btn-sm is-danger"
                        disabled={value.length <= 1 || lockedPrinciple}
                        onClick={() =>
                          onChange(
                            path,
                            value.filter((_, itemIndex) => itemIndex !== index),
                          )
                        }
                        type="button"
                      >
                        <Trash2 aria-hidden="true" size={13} />
                        Remove
                      </button>
                    </div>
                  ) : null}

                  {lockedPrinciple ? (
                    <small className="content-helper-note">
                      Move this principle&apos;s stories elsewhere before removing it.
                    </small>
                  ) : null}
                </div>
              </details>
            );
          })}
        </div>

        {canManageArray ? (
          <button
            className="studio-btn studio-btn-secondary studio-btn-sm content-add-btn"
            disabled={
              (canManageStories && (value.length >= 30 || principles.length === 0)) ||
              (canManageLinks && value.length >= maxLinks)
            }
            onClick={() => {
              const nextItem = isPrinciples
                ? {
                    id: `principle-${crypto.randomUUID()}`,
                    title: "A new principle",
                    imagePath: "",
                    fallbackImageId: "journalSummer",
                  }
                : canManageStories
                  ? {
                      imagePath: "",
                      principleId: principles[0]?.id ?? "",
                    }
                  : { label: "New link", href: "/contact" };
              onChange(path, [...value, nextItem]);
            }}
            type="button"
          >
            <Plus aria-hidden="true" size={14} />
            {isPrinciples
              ? "Add principle"
              : canManageStories
                ? "Add image"
                : "Add link"}
          </button>
        ) : null}

        {canManageStories && principles.length === 0 ? (
          <small className="content-helper-note">
            Add a principle before adding journal images.
          </small>
        ) : null}
      </div>
    );
  }

  if (isRecord(value)) {
    const entries = Object.entries(value);
    const primitiveEntries = entries.filter(([, child]) => !isRecord(child) && !Array.isArray(child));
    const nestedEntries = entries.filter(([, child]) => isRecord(child) || Array.isArray(child));

    // Top-level section container renders cleanly without outer border box
    if (depth === 0) {
      return (
        <div className="content-root-stack">
          {primitiveEntries.length > 0 ? (
            <section className="studio-card studio-card-padded">
              <h3 className="content-group-heading">General</h3>
              <div className="studio-form-grid">
                {primitiveEntries.map(([key, child]) => (
                  <EditorField
                    databaseReady={databaseReady}
                    depth={depth + 1}
                    fieldKey={key}
                    imageUrls={imageUrls}
                    journalStories={journalStories}
                    key={key}
                    onChange={onChange}
                    onImageUploaded={onImageUploaded}
                    path={[...path, key]}
                    principles={principles}
                    value={child}
                  />
                ))}
              </div>
            </section>
          ) : null}

          {nestedEntries.map(([key, child]) => (
            <section className="studio-card studio-card-padded" key={key}>
              <h3 className="content-group-heading">
                {path.join(".") === "pages.journal" && key === "stories"
                  ? "Journal images"
                  : humanize(key)}
              </h3>
              <EditorField
                databaseReady={databaseReady}
                depth={depth + 1}
                fieldKey={key}
                imageUrls={imageUrls}
                journalStories={journalStories}
                onChange={onChange}
                onImageUploaded={onImageUploaded}
                path={[...path, key]}
                principles={principles}
                value={child}
              />
            </section>
          ))}
        </div>
      );
    }

    // Nested object inside a card or array item: render flat sub-group instead of nested boxes
    return (
      <div className="content-sub-group is-full">
        {depth > 1 && !fieldKey.startsWith("item ") ? (
          <h4 className="content-subgroup-heading">{humanize(fieldKey)}</h4>
        ) : null}
        <div className="studio-form-grid">
          {entries.map(([key, child]) => (
            <EditorField
              databaseReady={databaseReady}
              depth={depth + 1}
              fieldKey={key}
              imageUrls={imageUrls}
              journalStories={journalStories}
              key={key}
              onChange={onChange}
              onImageUploaded={onImageUploaded}
              path={[...path, key]}
              principles={principles}
              value={child}
            />
          ))}
        </div>
      </div>
    );
  }

  return null;
}

export function SiteContentPanel({
  initialContent,
  initialImageUrls,
  contentDatabaseReady,
}: Props) {
  const router = useRouter();
  const [draft, setDraft] = useState<unknown>(initialContent);
  const [savedContent, setSavedContent] = useState(initialContent);
  const [storyImageUrls, setStoryImageUrls] = useState(initialImageUrls);
  const [activeSectionId, setActiveSectionId] = useState(sections[0].id);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<ContentMessage | null>(null);

  const activeSection = sections.find((section) => section.id === activeSectionId) ?? sections[0];
  const sectionValue = readPath(draft, activeSection.path);
  const rawPrinciples = readPath(draft, ["pages", "journal", "principles"]);
  const principles: Array<Pick<JournalPrinciple, "id" | "title">> = Array.isArray(rawPrinciples)
    ? rawPrinciples.flatMap((item) =>
        isRecord(item) && typeof item.id === "string" && typeof item.title === "string"
          ? [{ id: item.id, title: item.title }]
          : [],
      )
    : [];
  const rawStories = readPath(draft, ["pages", "journal", "stories"]);
  const journalStories: Array<{ principleId: string }> = Array.isArray(rawStories)
    ? rawStories.flatMap((item) =>
        isRecord(item) && typeof item.principleId === "string"
          ? [{ principleId: item.principleId }]
          : [],
      )
    : [];
  const hasChanges = JSON.stringify(draft) !== JSON.stringify(savedContent);

  function updateContent(path: string[], nextValue: unknown) {
    setDraft((current: unknown) => updatePath(current, path, nextValue));
    setMessage(null);
  }

  async function saveContent() {
    const parsed = siteContentSchema.safeParse(draft);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setMessage({
        error: true,
        text: issue
          ? `Review ${issue.path.join(".")}: ${issue.message}`
          : "Review the site content before saving.",
      });
      return;
    }

    setSaving(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/site-content", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const result = (await response.json().catch(() => ({}))) as {
        error?: string;
        saved?: boolean;
        warning?: string;
      };
      if (!response.ok || !result.saved) {
        throw new Error(result.error ?? "Could not save site content.");
      }
      setDraft(parsed.data);
      setSavedContent(parsed.data);
      setMessage({
        error: Boolean(result.warning),
        text: result.warning ?? "Site content saved and published.",
      });
      router.refresh();
    } catch (error) {
      setMessage({
        error: true,
        text: error instanceof Error ? error.message : "Could not save site content.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="studio-section-page">
      <header className="studio-stage-header">
        <div className="studio-stage-title">
          <div className="studio-stage-eyebrow">
            <span>Site content</span>
          </div>
          <h1>Copy, menus &amp; visibility</h1>
          <p className="studio-subtitle">
            Edit public-site copy, navigation links, page visibility, and Journal images.
          </p>
        </div>
        <div className="studio-stage-actions">
          {hasChanges ? <span className="studio-badge is-dirty">Unsaved changes</span> : null}
          <button
            className="studio-btn studio-btn-ghost"
            disabled={saving}
            onClick={() => {
              setDraft(DEFAULT_SITE_CONTENT);
              setMessage({ error: false, text: "Default content loaded. Publish changes to apply." });
            }}
            type="button"
          >
            Restore defaults
          </button>
          <button
            className="studio-btn studio-btn-primary"
            disabled={!contentDatabaseReady || !hasChanges || saving}
            onClick={() => void saveContent()}
            type="button"
          >
            {saving ? "Publishing…" : "Publish changes"}
          </button>
        </div>
      </header>

      {!contentDatabaseReady ? (
        <div className="studio-alert is-warning">
          <span>
            Apply <code>supabase/migrations/009_site_content.sql</code> in Supabase before publishing
            content changes.
          </span>
        </div>
      ) : null}

      {message ? (
        <div
          className={`studio-alert${message.error ? " is-error" : " is-success"}`}
          role={message.error ? "alert" : "status"}
        >
          <span>{message.text}</span>
          <button
            aria-label="Dismiss message"
            className="studio-icon-btn"
            onClick={() => setMessage(null)}
            type="button"
          >
            <X aria-hidden="true" size={14} />
          </button>
        </div>
      ) : null}

      <div className="content-workspace-split">
        <nav aria-label="Content sections" className="content-nav-rail">
          {sectionGroups.map((group) => (
            <div className="content-nav-group" key={group}>
              <span className="content-nav-group-label">{group}</span>
              <div className="content-nav-items">
                {sections
                  .filter((section) => section.group === group)
                  .map((section) => (
                    <button
                      aria-pressed={activeSectionId === section.id}
                      className={`content-nav-item${activeSectionId === section.id ? " is-active" : ""}`}
                      key={section.id}
                      onClick={() => {
                        setActiveSectionId(section.id);
                        setMessage(null);
                      }}
                      type="button"
                    >
                      {section.label}
                    </button>
                  ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="content-editor-stage">
          <div className="content-editor-header">
            <span className="eyebrow">{activeSection.group}</span>
            <h2>{activeSection.label}</h2>
            {activeSectionId === "visibility" ? (
              <p className="studio-subtitle">
                Turn off a page to make its URL unavailable and remove its header/footer links, or
                hide individual sections while keeping the page live.
              </p>
            ) : null}
          </div>

          {sectionValue !== undefined ? (
            <EditorField
              databaseReady={contentDatabaseReady}
              fieldKey={activeSection.label}
              imageUrls={storyImageUrls}
              journalStories={journalStories}
              onChange={updateContent}
              onImageUploaded={(path, url) =>
                setStoryImageUrls((current) => ({
                  ...current,
                  [path]: url,
                }))
              }
              path={activeSection.path}
              principles={principles}
              value={sectionValue}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

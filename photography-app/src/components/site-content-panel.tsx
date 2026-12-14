"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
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
      const result = await response.json().catch(() => ({})) as {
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
    <div className="site-content-field site-content-story-image-field">
      <span>{path[2] === "principles" ? "Principle cover" : "Story photograph"}</span>
      {previewUrl ? (
        <Image
          alt=""
          className="site-content-story-image-preview"
          height={240}
          src={previewUrl}
          width={360}
        />
      ) : (
        <p>{path[2] === "principles"
          ? "Upload a cover photograph for this principle."
          : "Upload an individual photograph for this story."}</p>
      )}
      <label className="site-content-story-image-upload">
        <span>{uploading ? "Uploading…" : value ? "Replace photograph" : "Choose photograph"}</span>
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
      {error ? <small role="alert">{error}</small> : null}
    </div>
  );
}

const sections: ContentSection[] = [
  { id: "identity", label: "Identity", path: ["identity"] },
  { id: "navigation", label: "Header menu", path: ["navigation"] },
  { id: "footer", label: "Footer", path: ["footer"] },
  { id: "visibility", label: "Visibility", path: ["visibility"] },
  { id: "home", label: "Homepage", path: ["pages", "home"] },
  { id: "about", label: "About", path: ["pages", "about"] },
  { id: "services", label: "Services", path: ["pages", "services"] },
  { id: "journal", label: "Journal", path: ["pages", "journal"] },
  { id: "portfolio", label: "Portfolio", path: ["pages", "portfolio"] },
  { id: "project", label: "Gallery stories", path: ["pages", "project"] },
  { id: "contact", label: "Contact", path: ["pages", "contact"] },
  { id: "privacy", label: "Privacy", path: ["pages", "privacy"] },
  { id: "viewer", label: "Photo viewer", path: ["viewer"] },
];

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
  return value.length > 110 || /(body|description|intro|paragraph|placeholder|message|statement|text)$/i.test(key);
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
}) {
  const isPrincipleRecord = path[0] === "pages" && path[1] === "journal" && path[2] === "principles";
  if (isPrincipleRecord && (fieldKey === "id" || fieldKey === "fallbackImageId")) return null;

  if (
    fieldKey === "imagePath"
    && typeof value === "string"
    && path[0] === "pages"
    && path[1] === "journal"
    && (path[2] === "stories" || path[2] === "principles")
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
        <label className="site-content-field">
          <span>Principle</span>
          <select
            onChange={(event) => onChange(path, event.target.value)}
            value={value}
          >
            {principles.map((principle) => (
                <option key={principle.id} value={principle.id}>{principle.title}</option>
              ))}
          </select>
        </label>
      );
    }
    return (
      <div className="site-content-fixed-field">
        <span>Image slot</span>
        <code>{humanize(value)}</code>
      </div>
    );
  }

  if (fieldKey === "imageId" && typeof value === "string") {
    return (
      <div className="site-content-fixed-field">
        <span>Image slot</span>
        <code>{humanize(value)}</code>
      </div>
    );
  }

  if (typeof value === "boolean") {
    return (
      <label className="site-content-visibility-toggle">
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
      <label className="site-content-field">
        <span>{label}</span>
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
          <small>Use an internal path, #anchor, https://, mailto: or tel: link.</small>
        ) : null}
        {fieldKey === "email" ? (
          <small>This controls public mail links; enquiry delivery still uses the CONTACT_EMAIL environment variable.</small>
        ) : null}
      </label>
    );
  }

  if (Array.isArray(value)) {
    const canManageLinks = fieldKey === "links";
    const canManageStories = path.join(".") === "pages.journal.stories";
    const maxLinks = path[0] === "navigation" ? 10 : 12;
    return (
      <fieldset className="site-content-array">
        <legend>{humanize(fieldKey)}</legend>
        <div className="site-content-array-items">
          {value.map((item, index) => {
            const itemPath = [...path, String(index)];
            return (
              <fieldset className="site-content-array-item" key={`${path.join(".")}-${index}`}>
                <legend>
                  {humanize(fieldKey)} {String(index + 1).padStart(2, "0")}
                </legend>
                <EditorField
                  fieldKey={`item ${index + 1}`}
                  databaseReady={databaseReady}
                  imageUrls={imageUrls}
                  journalStories={journalStories}
                  onChange={onChange}
                  onImageUploaded={onImageUploaded}
                  path={itemPath}
                  principles={principles}
                  value={item}
                />
                {canManageLinks || canManageStories || path.join(".") === "pages.journal.principles" ? (
                  <div className="site-content-item-actions">
                    <button
                      disabled={index === 0}
                      onClick={() => {
                        const next = [...value];
                        [next[index - 1], next[index]] = [next[index], next[index - 1]];
                        onChange(path, next);
                      }}
                      type="button"
                    >
                      Move up
                    </button>
                    <button
                      disabled={index === value.length - 1}
                      onClick={() => {
                        const next = [...value];
                        [next[index + 1], next[index]] = [next[index], next[index + 1]];
                        onChange(path, next);
                      }}
                      type="button"
                    >
                      Move down
                    </button>
                    <button
                      disabled={
                        value.length <= 1
                        || (
                          path.join(".") === "pages.journal.principles"
                          && journalStories.some((story) => (
                            isRecord(item) && story.principleId === item.id
                          ))
                        )
                      }
                      onClick={() => onChange(path, value.filter((_, itemIndex) => itemIndex !== index))}
                      type="button"
                    >
                      Remove
                    </button>
                  </div>
                ) : null}
                {path.join(".") === "pages.journal.principles"
                && isRecord(item)
                && journalStories.some((story) => story.principleId === item.id) ? (
                  <small>Move this principle&apos;s stories elsewhere before removing it.</small>
                ) : null}
              </fieldset>
            );
          })}
        </div>
        {canManageLinks || canManageStories || path.join(".") === "pages.journal.principles" ? (
          <button
            className="site-content-add-link"
            disabled={
              (canManageStories && (value.length >= 30 || principles.length === 0))
              || (canManageLinks && value.length >= maxLinks)
            }
            onClick={() => {
              const nextItem = path.join(".") === "pages.journal.principles"
                ? {
                    id: `principle-${crypto.randomUUID()}`,
                    title: "A new principle",
                    imagePath: "",
                    fallbackImageId: "journalSummer",
                  }
                : canManageStories
                  ? {
                      date: "New story",
                      category: "Journal",
                      title: "A new story",
                      slug: "",
                      body: "Write your story here.",
                      imagePath: "",
                      principleId: principles[0]?.id ?? "",
                      action: { label: "Read the story", href: "/journal" },
                    }
                  : { label: "New link", href: "/contact" };
              onChange(path, [...value, nextItem]);
            }}
            type="button"
          >
            {path.join(".") === "pages.journal.principles"
              ? "+ Add principle"
              : canManageStories
                ? "+ Add story"
                : "+ Add link"}
          </button>
        ) : null}
        {canManageStories && principles.length === 0 ? (
          <small>Add a principle before creating journal stories.</small>
        ) : null}
      </fieldset>
    );
  }

  if (isRecord(value)) {
    return (
      <fieldset className="site-content-object">
        <legend>{humanize(fieldKey)}</legend>
        <div className="site-content-fields">
          {Object.entries(value).map(([key, child]) => (
            <EditorField
              fieldKey={key}
              databaseReady={databaseReady}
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
      </fieldset>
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
    ? rawPrinciples.flatMap((item) => (
      isRecord(item) && typeof item.id === "string" && typeof item.title === "string"
        ? [{ id: item.id, title: item.title }]
        : []
    ))
    : [];
  const rawStories = readPath(draft, ["pages", "journal", "stories"]);
  const journalStories: Array<{ principleId: string }> = Array.isArray(rawStories)
    ? rawStories.flatMap((item) => (
      isRecord(item) && typeof item.principleId === "string"
        ? [{ principleId: item.principleId }]
        : []
    ))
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
      const result = await response.json().catch(() => ({})) as {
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
    <section className="admin-panel site-appearance-panel site-content-panel" aria-labelledby="site-content-heading">
      <header className="admin-panel-header">
        <h2 id="site-content-heading">Site content</h2>
        <span>WORDS · LINKS · MENUS</span>
      </header>
      <div className="admin-panel-content">
        <p className="appearance-intro">
          Edit public-site copy, links, and visibility. Gallery titles and descriptions remain in each gallery&apos;s editor.
        </p>
        {!contentDatabaseReady ? (
          <p className="appearance-setup-note">
            Apply <code>supabase/migrations/009_site_content.sql</code> in Supabase before publishing content changes.
          </p>
        ) : null}
        <div className="site-content-toolbar">
          <nav aria-label="Content sections" className="site-content-section-nav">
            {sections.map((section) => (
              <button
                aria-pressed={activeSectionId === section.id}
                className={activeSectionId === section.id ? "is-current" : ""}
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
          </nav>
          <div className="site-content-actions">
            <button
              className="text-button"
              disabled={saving}
              onClick={() => {
                setDraft(DEFAULT_SITE_CONTENT);
                setMessage({ error: false, text: "Default content loaded. Save to publish it." });
              }}
              type="button"
            >
              Restore defaults
            </button>
            <button
              className="admin-button"
              disabled={!contentDatabaseReady || !hasChanges || saving}
              onClick={() => void saveContent()}
              type="button"
            >
              {saving ? "Publishing…" : "Publish changes"}
            </button>
          </div>
        </div>
        {sectionValue !== undefined ? (
          <div className="site-content-editor">
            {activeSectionId === "visibility" ? (
              <p className="appearance-intro">
                Turn off a page to make its URL unavailable and remove its header/footer links, or hide individual sections while keeping the page available.
              </p>
            ) : null}
            <EditorField
              databaseReady={contentDatabaseReady}
              fieldKey={activeSection.label}
              imageUrls={storyImageUrls}
              journalStories={journalStories}
              onChange={updateContent}
              onImageUploaded={(path, url) => setStoryImageUrls((current) => ({
                ...current,
                [path]: url,
              }))}
              path={activeSection.path}
              principles={principles}
              value={sectionValue}
            />
          </div>
        ) : null}
        {message ? (
          <p
            className={`admin-message${message.error ? " is-error" : ""}`}
            role={message.error ? "alert" : "status"}
          >
            {message.text}
          </p>
        ) : null}
      </div>
    </section>
  );
}

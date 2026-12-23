import { getSupabaseClient, isSupabaseConfigured } from './client';
import { MemberDocument, MemberDocumentType } from '../../types';

const BUCKET_NAME = 'member-avatars';
const DOCUMENTS_BUCKET_NAME = 'member-documents';
const ALLOWED_DOC_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const DOC_MIME_TO_EXT: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024; // 10MB
const MAX_LOCAL_DOC_BYTES = 2 * 1024 * 1024; // 2MB safe cap for local fallback
const LOCAL_DOCS_STORAGE_KEY = 'bondhon_member_documents_local_v1';
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

/**
 * Inspects file magic bytes to verify actual image format rather than trusting
 * spoofable browser MIME types or file extensions.
 */
export function detectImageMimeFromBytes(bytes: Uint8Array): string | null {
  if (bytes.length < 12) return null;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  // GIF87a / GIF89a
  if (
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return 'image/gif';
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

export function sanitizeStorageSegment(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32) || 'member';
}

async function validateImageFile(
  file: File,
  maxBytes: number
): Promise<{ valid: true; detectedMime: string; ext: string } | { valid: false; error: string }> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return { valid: false, error: 'Invalid file format. Only JPG, PNG, WebP, or GIF images are allowed.' };
  }
  if (file.size <= 0 || file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    return { valid: false, error: `File size exceeds ${maxMb}MB limit. Please upload a smaller image.` };
  }
  const headerSlice = await file.slice(0, 16).arrayBuffer();
  const detectedMime = detectImageMimeFromBytes(new Uint8Array(headerSlice));
  if (!detectedMime || !ALLOWED_MIME_TYPES.has(detectedMime)) {
    return { valid: false, error: 'File contents do not match a valid JPG, PNG, WebP, or GIF image.' };
  }
  return { valid: true, detectedMime, ext: MIME_TO_EXT[detectedMime] || 'jpg' };
}

export async function uploadMemberAvatar(
  memberCode: string,
  file: File
): Promise<{ success: boolean; url?: string; error?: string }> {
  const check = await validateImageFile(file, 3 * 1024 * 1024);
  if (!check.valid) {
    return { success: false, error: check.error };
  }

  const client = getSupabaseClient();
  if (!isSupabaseConfigured() || !client) {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read image file'));
      reader.readAsDataURL(file);
    });
    return { success: true, url: dataUrl };
  }

  try {
    const safeCode = sanitizeStorageSegment(memberCode);
    const randSuffix = Math.random().toString(36).slice(2, 8);
    const filePath = `avatars/${safeCode}_${Date.now()}_${randSuffix}.${check.ext}`;

    const { error: uploadError } = await client.storage
      .from(BUCKET_NAME)
      .upload(filePath, file, {
        contentType: check.detectedMime,
        cacheControl: '3600',
        upsert: true,
      });

    if (uploadError) {
      return { success: false, error: `Storage upload error: ${uploadError.message}` };
    }

    const { data } = client.storage.from(BUCKET_NAME).getPublicUrl(filePath);
    return { success: true, url: data.publicUrl };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

export async function deleteMemberAvatar(fileUrl: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!isSupabaseConfigured() || !client || !fileUrl) return true;

  try {
    const urlObj = new URL(fileUrl);
    const pathParts = urlObj.pathname.split(`${BUCKET_NAME}/`);
    if (pathParts.length > 1) {
      const filePath = decodeURIComponent(pathParts[1]);
      if (filePath.includes('..') || !filePath.startsWith('avatars/')) return false;
      await client.storage.from(BUCKET_NAME).remove([filePath]);
    }
    return true;
  } catch {
    return false;
  }
}

export async function uploadProjectImage(
  file: File
): Promise<{ success: boolean; url?: string; error?: string }> {
  const check = await validateImageFile(file, 4 * 1024 * 1024);
  if (!check.valid) {
    return { success: false, error: check.error };
  }

  const client = getSupabaseClient();
  if (!isSupabaseConfigured() || !client) {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read image file'));
      reader.readAsDataURL(file);
    });
    return { success: true, url: dataUrl };
  }

  try {
    const randSuffix = Math.random().toString(36).slice(2, 8);
    const filePath = `projects/proj_${Date.now()}_${randSuffix}.${check.ext}`;

    for (const bucket of ['project-images', BUCKET_NAME]) {
      const { error: uploadError } = await client.storage
        .from(bucket)
        .upload(filePath, file, {
          contentType: check.detectedMime,
          cacheControl: '3600',
          upsert: true,
        });

      if (!uploadError) {
        const { data } = client.storage.from(bucket).getPublicUrl(filePath);
        return { success: true, url: data.publicUrl };
      }
    }

    return {
      success: false,
      error: 'Storage upload failed. Please paste a dynamic Image URL link instead.',
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

// ==============================================================================
// Private Member Documents Storage (Filled Join Forms, NID Copies, etc.)
// Strictly validates magic bytes for PDF/JPEG/PNG/WebP & uses short-lived signed URLs.
// ==============================================================================

export function detectDocumentMimeFromBytes(bytes: Uint8Array): string | null {
  if (bytes.length < 5) return null;
  // PDF: %PDF- (25 50 44 46 2D)
  if (
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    return 'application/pdf';
  }
  const imgMime = detectImageMimeFromBytes(bytes);
  if (imgMime && ALLOWED_DOC_MIME_TYPES.has(imgMime)) {
    return imgMime;
  }
  return null;
}

function readLocalDocsMap(): Record<string, MemberDocument[]> {
  try {
    const raw = window.localStorage.getItem(LOCAL_DOCS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalDocsMap(map: Record<string, MemberDocument[]>): void {
  window.localStorage.setItem(LOCAL_DOCS_STORAGE_KEY, JSON.stringify(map));
}

function isMissingBackendResourceError(message: string): boolean {
  const m = message.toLowerCase();
  return (
    m.includes('member_documents') && (m.includes('does not exist') || m.includes('schema cache'))
  ) || m.includes('bucket not found');
}

function sanitizeFileName(name: string): string {
  const cleaned = name.replace(/[^\w.\-\u0980-\u09FF\s]/g, '').trim();
  return cleaned.slice(0, 120) || 'document';
}

export async function listMemberDocuments(
  memberId: string
): Promise<{ documents: MemberDocument[]; usingLocalFallback: boolean; error?: string }> {
  const localDocs = readLocalDocsMap()[memberId] || [];
  const client = getSupabaseClient();

  if (!isSupabaseConfigured() || !client) {
    return { documents: localDocs, usingLocalFallback: true };
  }

  try {
    const { data, error } = await client
      .from('member_documents')
      .select('id, member_id, doc_type, title, file_path, file_name, mime_type, file_size, uploaded_by, created_at')
      .eq('member_id', memberId)
      .order('created_at', { ascending: false });

    if (error) {
      if (isMissingBackendResourceError(error.message)) {
        return {
          documents: localDocs,
          usingLocalFallback: true,
        };
      }
      return { documents: localDocs, usingLocalFallback: false, error: error.message };
    }

    const rows = (data || []) as MemberDocument[];
    if (rows.length === 0) {
      return { documents: [], usingLocalFallback: false };
    }

    const signedDocs = await Promise.all(
      rows.map(async (doc) => {
        try {
          const { data: signed } = await client.storage
            .from(DOCUMENTS_BUCKET_NAME)
            .createSignedUrl(doc.file_path, 3600);
          return { ...doc, signed_url: signed?.signedUrl || null, is_local: false };
        } catch {
          return { ...doc, signed_url: null, is_local: false };
        }
      })
    );

    return { documents: signedDocs, usingLocalFallback: false };
  } catch (err: unknown) {
    return {
      documents: localDocs,
      usingLocalFallback: true,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function uploadMemberDocument(params: {
  memberId: string;
  file: File;
  docType: MemberDocumentType;
  title: string;
  uploadedBy?: string | null;
}): Promise<{
  success: boolean;
  document?: MemberDocument;
  usingLocalFallback?: boolean;
  error?: string;
}> {
  const { memberId, file, docType, title, uploadedBy } = params;

  if (!memberId || !/^[a-zA-Z0-9_-]{4,80}$/.test(memberId)) {
    return { success: false, error: 'Invalid member reference.' };
  }

  if (file.size <= 0 || file.size > MAX_DOCUMENT_BYTES) {
    return {
      success: false,
      error: 'ফাইলের সাইজ সর্বোচ্চ ১০MB হতে পারবে। অনুগ্রহ করে ছোট ফাইল আপলোড করুন।',
    };
  }

  const headerSlice = await file.slice(0, 16).arrayBuffer();
  const detectedMime = detectDocumentMimeFromBytes(new Uint8Array(headerSlice));
  if (!detectedMime || !ALLOWED_DOC_MIME_TYPES.has(detectedMime)) {
    return {
      success: false,
      error: 'শুধুমাত্র বৈধ PDF, JPG, PNG বা WebP ফাইল আপলোড করা যাবে।',
    };
  }

  const ext = DOC_MIME_TO_EXT[detectedMime] || 'pdf';
  const cleanTitle = title.trim().slice(0, 120) || 'Filled Member Form';
  const cleanFileName = sanitizeFileName(file.name);

  const saveLocalFallback = async (): Promise<{
    success: boolean;
    document?: MemberDocument;
    usingLocalFallback: boolean;
    error?: string;
  }> => {
    if (file.size > MAX_LOCAL_DOC_BYTES) {
      return {
        success: false,
        usingLocalFallback: true,
        error:
          'সার্ভার স্টোরেজ সক্রিয় না থাকায় লোকাল মোডে সর্বোচ্চ ২MB ফাইল রাখা যাবে। Supabase migration রান করলে ১০MB পর্যন্ত রাখা যাবে।',
      };
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
    const localDoc: MemberDocument = {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      member_id: memberId,
      doc_type: docType,
      title: cleanTitle,
      file_path: `local/${memberId}/${Date.now()}.${ext}`,
      file_name: cleanFileName,
      mime_type: detectedMime,
      file_size: file.size,
      uploaded_by: uploadedBy || null,
      created_at: new Date().toISOString(),
      signed_url: dataUrl,
      is_local: true,
    };
    const map = readLocalDocsMap();
    map[memberId] = [localDoc, ...(map[memberId] || [])];
    try {
      writeLocalDocsMap(map);
    } catch {
      return {
        success: false,
        usingLocalFallback: true,
        error: 'ব্রাউজার স্টোরেজ পূর্ণ। অনুগ্রহ করে ছোট ফাইল দিন অথবা Supabase migration চালু করুন।',
      };
    }
    return { success: true, document: localDoc, usingLocalFallback: true };
  };

  const client = getSupabaseClient();
  if (!isSupabaseConfigured() || !client) {
    return saveLocalFallback();
  }

  try {
    const safeDocType = sanitizeStorageSegment(docType);
    const randSuffix = Math.random().toString(36).slice(2, 8);
    const filePath = `${memberId}/${safeDocType}_${Date.now()}_${randSuffix}.${ext}`;

    const { error: uploadErr } = await client.storage
      .from(DOCUMENTS_BUCKET_NAME)
      .upload(filePath, file, {
        contentType: detectedMime,
        cacheControl: '3600',
        upsert: false,
      });

    if (uploadErr) {
      if (isMissingBackendResourceError(uploadErr.message)) {
        return saveLocalFallback();
      }
      return { success: false, error: `ফাইল আপলোড ব্যর্থ হয়েছে: ${uploadErr.message}` };
    }

    const { data: inserted, error: dbErr } = await client
      .from('member_documents')
      .insert({
        member_id: memberId,
        doc_type: docType,
        title: cleanTitle,
        file_path: filePath,
        file_name: cleanFileName,
        mime_type: detectedMime,
        file_size: file.size,
        uploaded_by: uploadedBy || null,
      })
      .select('id, member_id, doc_type, title, file_path, file_name, mime_type, file_size, uploaded_by, created_at')
      .single();

    if (dbErr || !inserted) {
      await client.storage.from(DOCUMENTS_BUCKET_NAME).remove([filePath]).catch(() => undefined);
      if (dbErr && isMissingBackendResourceError(dbErr.message)) {
        return saveLocalFallback();
      }
      return {
        success: false,
        error: `ডকুমেন্ট রেকর্ড সংরক্ষণ ব্যর্থ হয়েছে: ${dbErr?.message || 'Unknown error'}`,
      };
    }

    const { data: signed } = await client.storage
      .from(DOCUMENTS_BUCKET_NAME)
      .createSignedUrl(filePath, 3600);

    return {
      success: true,
      document: {
        ...(inserted as MemberDocument),
        signed_url: signed?.signedUrl || null,
        is_local: false,
      },
      usingLocalFallback: false,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function deleteMemberDocument(
  doc: MemberDocument
): Promise<{ success: boolean; error?: string }> {
  if (doc.is_local || doc.id.startsWith('local-')) {
    const map = readLocalDocsMap();
    map[doc.member_id] = (map[doc.member_id] || []).filter((d) => d.id !== doc.id);
    writeLocalDocsMap(map);
    return { success: true };
  }

  const client = getSupabaseClient();
  if (!isSupabaseConfigured() || !client) {
    return { success: false, error: 'Database connection unavailable.' };
  }

  if (doc.file_path.includes('..') || !doc.file_path.startsWith(`${doc.member_id}/`)) {
    return { success: false, error: 'Invalid document storage path.' };
  }

  try {
    const { error: dbErr } = await client
      .from('member_documents')
      .delete()
      .eq('id', doc.id);

    if (dbErr) {
      return { success: false, error: dbErr.message };
    }

    await client.storage.from(DOCUMENTS_BUCKET_NAME).remove([doc.file_path]).catch(() => undefined);
    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}


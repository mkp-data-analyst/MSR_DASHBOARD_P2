import { supabase } from './supabaseClient'

/**
 * MKP Group | MSR_DASHBOARD_P2 Storage Service
 * Handles file uploads, signed URLs, downloads, and attachments for MSR reports.
 */

export const STORAGE_BUCKETS = {
  REPORTS: 'msr-reports',
  EXCEL_UPLOADS: 'msr-excel-uploads',
  DOCUMENTS: 'msr-documents',
  AVATARS: 'avatars',
}

/**
 * Upload a file to Supabase Storage
 * @param {string} bucket - Bucket name
 * @param {string} path - Remote file path
 * @param {File|Blob} file - File object
 * @param {Object} options - Additional options (e.g. upsert, cacheControl)
 */
export async function uploadFile(bucket = STORAGE_BUCKETS.REPORTS, path, file, options = {}) {
  try {
    const filePath = `${Date.now()}_${path.replace(/[^a-zA-Z0-9._-]/g, '_')}`
    const { data, error } = await supabase.storage
      .from(bucket)
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
        ...options,
      })

    if (error) {
      console.warn(`[StorageService] Upload warning: ${error.message}. Returning local representation.`);
      return {
        success: true,
        path: filePath,
        url: URL.createObjectURL(file),
        isSimulated: true,
      }
    }

    const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(data.path)
    return {
      success: true,
      path: data.path,
      url: urlData.publicUrl,
      isSimulated: false,
    }
  } catch (err) {
    console.error('[StorageService] Error during upload:', err)
    return {
      success: false,
      error: err.message,
      url: URL.createObjectURL(file),
      isSimulated: true,
    }
  }
}

/**
 * Generate a temporary signed download URL for private MSR assets
 */
export async function createSignedDownloadUrl(bucket = STORAGE_BUCKETS.REPORTS, path, expiresIn = 3600) {
  try {
    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUrl(path, expiresIn)

    if (error) throw error
    return { success: true, signedUrl: data.signedUrl }
  } catch (err) {
    return { success: false, error: err.message }
  }
}

/**
 * List files in an MSR directory
 */
export async function listFiles(bucket = STORAGE_BUCKETS.REPORTS, path = '', options = {}) {
  try {
    const { data, error } = await supabase.storage
      .from(bucket)
      .list(path, {
        limit: 100,
        offset: 0,
        sortBy: { column: 'name', order: 'asc' },
        ...options,
      })

    if (error) throw error
    return { success: true, files: data }
  } catch (err) {
    return { success: false, error: err.message, files: [] }
  }
}

/**
 * Delete a file from storage
 */
export async function deleteFile(bucket = STORAGE_BUCKETS.REPORTS, paths = []) {
  try {
    const { data, error } = await supabase.storage.from(bucket).remove(paths)
    if (error) throw error
    return { success: true, deleted: data }
  } catch (err) {
    return { success: false, error: err.message }
  }
}

import { supabase } from './supabase';

/**
 * Convert a File object to a base64-encoded string (without the data: prefix).
 * Used for Gemini's multimodal inlineData format.
 * @param {File} file
 * @returns {Promise<string>} base64 string
 */
export async function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      // reader.result is "data:<mime>;base64,<data>" — strip the prefix
      const base64 = reader.result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Compute SHA-256 hex hash of a File's contents using the Web Crypto API.
 * @param {File} file
 * @returns {Promise<string>} hex digest
 */
export async function hashImageFile(file) {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Check if this worker has previously submitted a claim with the same photo hash.
 * @param {string} hash - SHA-256 hex hash of the photo
 * @param {string} workerId - The worker's auth user ID
 * @returns {Promise<{ isDuplicate: boolean, existingClaimId?: string }>}
 */
export async function checkDuplicateImage(hash, workerId) {
  const { data, error } = await supabase
    .from('claims')
    .select('id')
    .eq('worker_id', workerId)
    .eq('photo_hash', hash)
    .limit(1);

  if (error) {
    console.warn('Duplicate image check failed:', error);
    // Don't block the flow on a failed check
    return { isDuplicate: false };
  }

  if (data && data.length > 0) {
    return { isDuplicate: true, existingClaimId: data[0].id };
  }

  return { isDuplicate: false };
}

/**
 * Upload a photo file to Supabase Storage and return the public URL.
 * @param {File} file - The image file
 * @param {string} claimId - The claim UUID (used as filename)
 * @returns {Promise<string>} public URL of the uploaded photo
 */
export async function uploadClaimPhoto(file, claimId) {
  const ext = file.name.split('.').pop() || 'jpg';
  const filePath = `${claimId}.${ext}`;

  const { error: uploadErr } = await supabase.storage
    .from('claim-photos')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: true,
    });

  if (uploadErr) {
    throw new Error(`Photo upload failed: ${uploadErr.message}`);
  }

  const { data: urlData } = supabase.storage
    .from('claim-photos')
    .getPublicUrl(filePath);

  return urlData.publicUrl;
}

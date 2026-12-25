import { v2 as cloudinary } from "cloudinary";
import { Readable } from "stream";

const configure = () => {
  const required = ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"];
  const missing = required.filter((name) => !process.env[name]);
  if (missing.length) {
    const error = new Error(`Missing Cloudinary configuration: ${missing.join(", ")}`);
    error.code = "CLOUDINARY_CONFIG_ERROR";
    throw error;
  }
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
};

export const uploadToCloudinary = (buffer, folder) =>
  new Promise((resolve, reject) => {
    try {
      configure();
    } catch (error) {
      reject(error);
      return;
    }
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: "image", overwrite: false, unique_filename: true },
      (error, result) => error ? reject(error) : resolve(result)
    );
    Readable.from(buffer).pipe(stream);
  });

export const destroyCloudinaryImage = async (url) => {
  if (!url || !/^https?:\/\//i.test(url)) return;
  try {
    configure();
    const parts = url.split("/upload/");
    if (parts.length !== 2) return;
    const path = parts[1].replace(/^v\d+\//, "");
    const publicId = path.replace(/\.[^.\/]+$/, "");
    await cloudinary.uploader.destroy(publicId, { resource_type: "image", invalidate: true });
  } catch (error) {
    console.error("Cloudinary delete failed:", error.message);
  }
};

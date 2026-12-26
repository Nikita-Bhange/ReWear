export const imageUrl = (image) => {
  if (!image) return "";
  if (/^https?:\/\//i.test(image)) return image;
  return `${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/uploads/${image}`;
};

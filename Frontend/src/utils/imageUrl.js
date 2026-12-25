export const imageUrl = (image) => {
  if (!image) return "";
  if (/^https?:\/\//i.test(image)) return image;
  return `http://localhost:8000/uploads/${image}`;
};

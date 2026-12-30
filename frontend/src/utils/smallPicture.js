const SIZE = 400;

/**
 * A small square JPEG from the middle of a picture. Drawing it again also leaves out what cameras
 * save with a photo, such as the place where it was taken.
 */
export async function smallPicture(file) {
  const picture = await createImageBitmap(file);
  const side = Math.min(picture.width, picture.height);
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext('2d');
  context.fillStyle = 'white'; // JPEG has no transparency.
  context.fillRect(0, 0, SIZE, SIZE);
  context.drawImage(
    picture,
    (picture.width - side) / 2,
    (picture.height - side) / 2,
    side,
    side,
    0,
    0,
    SIZE,
    SIZE,
  );
  picture.close();
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/jpeg', 0.9);
  });
}

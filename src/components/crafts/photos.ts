/* The photographs the Carousel and Folder demos hold, from Unsplash
   (Unsplash licence), saved here at the size each demo draws them: the
   carousel's at twice its 136px tile, the folder's at 110px. Served from
   this site rather than images.unsplash.com, so the carousel's focused
   photo, its page's largest paint, costs no second connection on a slow
   phone. The files are Unsplash's own q=80 renditions, unchanged. */
import carousel1 from "@/assets/photos/carousel-1.jpg";
import carousel2 from "@/assets/photos/carousel-2.jpg";
import carousel3 from "@/assets/photos/carousel-3.jpg";
import folder1 from "@/assets/photos/folder-1.jpg";
import folder2 from "@/assets/photos/folder-2.jpg";
import folder3 from "@/assets/photos/folder-3.jpg";

export const PHOTOS: readonly string[] = [carousel1, carousel2, carousel3];

export const FOLDER_PHOTOS: readonly string[] = [folder1, folder2, folder3];

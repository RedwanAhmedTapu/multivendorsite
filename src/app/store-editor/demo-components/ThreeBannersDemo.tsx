import { ThreeBanners } from "../componentspreview/ThreeBanners";

const DEMO_FORM_DATA = {
  bannerImages: [
    "https://cdn.pixabay.com/photo/2016/11/19/18/06/feet-1840619_1280.jpg",
    "https://cdn.pixabay.com/photo/2017/08/01/11/48/woman-2564660_1280.jpg",
    "https://cdn.pixabay.com/photo/2016/11/29/09/10/man-1868730_1280.jpg",
  ],
};

export const ThreeBannersDemo = () => (
  <ThreeBanners formData={DEMO_FORM_DATA} viewMode="desktop" />
);

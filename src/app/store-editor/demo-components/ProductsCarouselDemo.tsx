import { ProductsCarousel } from "../componentspreview/ProductCarosoel";

const DEMO_FORM_DATA = {
  title: "Recommended For You",
  sideImage: "https://cdn.pixabay.com/photo/2015/08/18/11/32/seal-893797_1280.png",
  products: [
    {
      name: "Lancome Advanced Genifique Youth Activating Serum",
      price: "৳11,520",
      originalPrice: "৳14,400",
      discount: "-20%",
      rating: 4.5,
      reviews: 2,
      image: "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=200&h=200&fit=crop",
    },
    {
      name: "Estee Lauder Advanced Night Repair Serum",
      price: "৳8,640",
      originalPrice: "৳10,800",
      discount: "-20%",
      rating: 4.8,
      reviews: 15,
      image: "https://images.unsplash.com/photo-1571875257727-256c39da42af?w=200&h=200&fit=crop",
    },
    {
      name: "L'Oreal Paris Revitalift Hyaluronic Acid Serum",
      price: "৳2,880",
      originalPrice: "৳3,600",
      discount: "-20%",
      rating: 4.3,
      reviews: 8,
      image: "https://images.unsplash.com/photo-1617897903246-719242758050?w=200&h=200&fit=crop",
    },
    {
      name: "Olay Regenerist Micro-Sculpting Cream",
      price: "৳4,320",
      originalPrice: "৳5,400",
      discount: "-20%",
      rating: 4.6,
      reviews: 12,
      image: "https://images.unsplash.com/photo-1556228578-8c89e6adf883?w=200&h=200&fit=crop",
    },
  ],
};

export const ProductsCarouselDemo = () => (
  <ProductsCarousel formData={DEMO_FORM_DATA} viewMode="desktop" />
);

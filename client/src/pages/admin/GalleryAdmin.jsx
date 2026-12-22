import GalleryManager from '../../components/admin/GalleryManager.jsx';

export default function GalleryAdmin() {
  return (
    <GalleryManager
      url="/gallery"
      title="Fotos"
      description="La galería de todo el batallón. Las fotos de las publicaciones también se suman acá."
    />
  );
}

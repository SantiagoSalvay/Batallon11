import PostsManager from '../../components/admin/PostsManager.jsx';

export default function PostsAdmin() {
  return (
    <PostsManager
      url="/posts"
      // Sin `drafts` el servidor sólo devuelve las publicadas.
      params={{ limit: 100, drafts: 1 }}
      title="Publicaciones"
      description="Novedades de todo el batallón. Se ven en la portada y en la página Publicaciones."
    />
  );
}

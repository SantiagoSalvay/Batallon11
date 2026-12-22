import PostsManager from '../../components/admin/PostsManager.jsx';
import StagePicker, { NoStage, useStageScope } from '../../components/admin/StageScope.jsx';

export default function StagePostsAdmin() {
  const { stage, isCoordinator } = useStageScope();
  if (!stage) return <NoStage />;

  return (
    <PostsManager
      key={stage.slug}
      url="/stage-posts"
      params={{ stageSlug: stage.slug }}
      stageSlug={stage.slug}
      title={isCoordinator ? 'Publicaciones' : `Publicaciones de ${stage.name}`}
      description={`Se ven en la portada y en la página de ${stage.name}.`}
    >
      {!isCoordinator && <StagePicker stage={stage} />}
    </PostsManager>
  );
}

import GalleryManager from '../../components/admin/GalleryManager.jsx';
import StagePicker, { NoStage, useStageScope } from '../../components/admin/StageScope.jsx';

export default function StageGalleryAdmin() {
  const { stage, isCoordinator } = useStageScope();
  if (!stage) return <NoStage />;

  return (
    <GalleryManager
      key={stage.slug}
      url="/stage-gallery"
      params={{ stageSlug: stage.slug }}
      stageSlug={stage.slug}
      title={isCoordinator ? 'Fotos' : `Fotos de ${stage.name}`}
      description={`Se ven en la página de ${stage.name}. Las fotos de sus publicaciones también se suman acá.`}
    >
      {!isCoordinator && <StagePicker stage={stage} />}
    </GalleryManager>
  );
}

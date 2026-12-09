import PressableHaptic from 'ui/components/PressableHaptic';
import SvgIcon from 'ui/components/SvgIcon';

function HeaderIcon({
  onPress,
  name = 'check',
  color = 'white',
}: {
  onPress: () => void;
  name?: string;
  color?: string;
}) {
  return (
    <PressableHaptic onPress={onPress}>
      <SvgIcon name={name} color={color} />
    </PressableHaptic>
  );
}
export default HeaderIcon;

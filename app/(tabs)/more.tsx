import { Text, View } from 'react-native';

export default function MoreScreen() {
  return (
    <View className="flex-1 px-5 py-4">
      <Text className="text-[20px] font-semibold text-[#111827] dark:text-white">
        Plus
      </Text>
      <Text className="mt-3 text-[#6B7280] dark:text-[#94A3B8]">
        (Placeholder) Paramètres + matières + périodes + import/export JSON + export PDF.
      </Text>
    </View>
  );
}


import { Checkbox, Flex, Text } from "@radix-ui/themes";

/** Asked per import and never ticked for anyone: it is consent (ADR-0030). */
export function EmailWhenDone({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <Text as="label" size="2">
      <Flex gap="2" align="start">
        <Checkbox
          checked={checked}
          onCheckedChange={(value) => onChange(value === true)}
        />
        <span>
          Email me when it’s done.{" "}
          <Text color="gray">
            A long history takes a while, and you don’t have to wait here.
          </Text>
        </span>
      </Flex>
    </Text>
  );
}

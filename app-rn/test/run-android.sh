# Walks through the app on the running emulator. Starts over only when the connection to the emulator itself was lost;
# a step that fails in the app still fails the check.
for try in 1 2 3; do
  maestro test ../test/native-flow.yaml > flow.txt 2>&1 && {
    cat flow.txt
    # The picture has to be in the gallery folder
    adb shell ls -la /sdcard/Pictures/만다메 && adb pull /sdcard/Pictures/만다메 saved && ls saved | grep png && exit 0
    exit 1
  }
  cat flow.txt
  grep -q "device 'emulator-[0-9]*' not found" flow.txt || break
  echo "::warning::Lost the emulator (try $try), starting over"
  timeout 120 adb wait-for-device || break
  sleep 10
done
adb logcat -d -t 400 > logcat.txt
adb exec-out screencap -p > failed.png
exit 1

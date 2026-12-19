# NanoHTTPD
-keep class fi.iki.elonen.** { *; }

# Emscripten/WASM glue não é tocado pelo R8 (é asset), mas mantém seguro:
-keepattributes *Annotation*
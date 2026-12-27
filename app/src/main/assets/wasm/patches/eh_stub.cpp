// Stub de __cxa_throw para o build COMPAT (wasm baseline).
// Os archives do melonDS/teakra/fmt referenciam __cxa_throw (caminhos de
// erro que na prática nunca rodam nesta configuração: config estática,
// sem exceções de arquivo). O app não captura exceções em nenhum lugar
// (nenhum __cxa_begin_catch nos archives), então um throw accidental
// equivaleria a um crash de qualquer forma — abortamos de forma limpa.
// Demais símbolos __cxa_* (allocate_exception, bad_cast, pure_virtual,
// guard, atexit) já vêm do libc++abi-noexcept do emscripten.
// Isso permite linkar SEM -fwasm-exceptions (exigiria WebView Chrome 95+).
#include <cstdlib>

extern "C" void __cxa_throw(void*, void*, void*) { abort(); }

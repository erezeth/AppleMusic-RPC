#[cfg(windows)]
use std::{env, fs, path::PathBuf};

fn main() {
    #[cfg(windows)]
    test_manifest();
    tauri_build::try_build(
        tauri_build::Attributes::new()
            .windows_attributes(tauri_build::WindowsAttributes::new_without_app_manifest()),
    )
    .expect("failed to run tauri-build");
}

#[cfg(windows)]
fn test_manifest() {
    let out = PathBuf::from(env::var("OUT_DIR").expect("OUT_DIR is set by cargo"));
    let manifest = out.join("test.manifest");
    fs::write(
        &manifest,
        r#"<assembly xmlns="urn:schemas-microsoft-com:asm.v1" manifestVersion="1.0">
  <dependency>
    <dependentAssembly>
      <assemblyIdentity
        type="win32"
        name="Microsoft.Windows.Common-Controls"
        version="6.0.0.0"
        processorArchitecture="*"
        publicKeyToken="6595b64144ccf1df"
        language="*"
      />
    </dependentAssembly>
  </dependency>
</assembly>"#,
    )
    .expect("write test manifest");

    let rc = out.join("test.rc");
    fs::write(
        &rc,
        format!(
            "1 24 \"{}\"\n",
            manifest.display().to_string().replace('\\', "/")
        ),
    )
    .expect("write test resource script");

    let _ = embed_resource::compile_for_everything(&rc, embed_resource::NONE);
}

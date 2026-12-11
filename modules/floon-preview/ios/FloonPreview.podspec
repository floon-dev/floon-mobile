Pod::Spec.new do |s|
  s.name           = 'FloonPreview'
  s.version        = '1.0.0'
  s.summary        = "A project's web app in the app's browser, through floon."
  s.description    = "A proxy on the phone's loopback whose connections the app carries to floon, and the web views set to use it."
  s.license        = 'MIT'
  s.author         = 'floon'
  s.homepage       = 'https://floon.dev'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = '**/*.{h,m,swift}'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end

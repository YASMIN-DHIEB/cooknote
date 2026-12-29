#import <React/RCTBridgeModule.h>

@interface CookNoteSplashModule : NSObject <RCTBridgeModule>
@end

@implementation CookNoteSplashModule

RCT_EXPORT_MODULE(CookNoteSplash)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

RCT_EXPORT_METHOD(markReady)
{
  dispatch_async(dispatch_get_main_queue(), ^{
    [[NSNotificationCenter defaultCenter] postNotificationName:@"CookNoteSplashReady" object:nil];
  });
}

@end

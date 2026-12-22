# Checks that .github/workflows/update.yml rides out a deploy that cannot find the upload yet.
# It walks the pages job's steps the way GitHub does (if, continue-on-error, outcome), with made-up deploy
# results. Nothing here reaches GitHub. Usage: ruby tests/workflow/check_deploy.rb [path/to/update.yml]
require "yaml"

path = ARGV[0] || File.expand_path("../../.github/workflows/update.yml", __dir__)
JOB = YAML.load_file(path)["jobs"]["pages"]
fails = 0

# deploys: the result of each try at deploying, in order. Returns [job ok?, tries made, seconds waited, page address]
def walk(deploys)
  tries = 0; waited = 0; ok = true; outcomes = {}; urls = {}
  JOB["steps"].each do |s|
    cond = s["if"].to_s
    run = case cond
          when "" then ok
          when "always()" then true
          when /\Asteps\.(\w+)\.outcome == 'failure'\z/ then ok && outcomes[$1] == "failure"
          else abort "This check does not know the condition: #{cond}"
          end
    result = "skipped"
    if run
      result = "success"
      if s["uses"].to_s.start_with?("actions/deploy-pages@")
        result = deploys[tries] ? "success" : "failure"
        tries += 1
        urls[s["id"]] = "https://rollcorn.com/" if result == "success"
      end
      waited += $1.to_i if s["run"].to_s =~ /\Asleep (\d+)\z/
      ok = false if result == "failure" && !s["continue-on-error"]
    end
    outcomes[s["id"]] = result if s["id"]
  end
  url = JOB["environment"]["url"].scan(/steps\.(\w+)\.outputs\.page_url/).flatten.map { |id| urls[id] }.compact.first
  [ok, tries, waited, url]
end

check = lambda do |name, good, got|
  puts "#{good ? 'ok  ' : 'FAIL'} #{name} #{good ? '' : got.inspect}"
  fails += 1 unless good
end

r = walk([true]);                check.("first try works: one try, no wait", r[0] && r[1] == 1 && r[2] == 0 && r[3], r)
r = walk([false, true]);         check.("upload not listed yet: second try works", r[0] && r[1] == 2 && r[2] >= 10 && r[3], r)
r = walk([false, false, true]);  check.("slow listing (over 46 s): third try works", r[0] && r[1] == 3 && r[2] >= 60 && r[3], r)
r = walk([false, false, false]); check.("a deploy that never works still fails the run", !r[0] && r[1] == 3 && r[3].nil?, r)
ups = JOB["steps"].count { |s| s["uses"].to_s.start_with?("actions/upload-pages-artifact@") }
check.("the site is uploaded once (two uploads break the deploy)", ups == 1, ups)
exit(fails.zero? ? 0 : 1)

name := "depvion-sample-scala"

version := "0.1.0"

scalaVersion := "2.13.10"

libraryDependencies ++= Seq(
  "com.typesafe.akka" %% "akka-actor" % "2.6.0",
  "com.typesafe.akka" %% "akka-stream" % "2.6.0",
  "ch.qos.logback" % "logback-classic" % "1.2.0",
  "com.fasterxml.jackson.core" % "jackson-databind" % "2.9.10",
  "org.scalatest" %% "scalatest" % "3.2.0" % Test
)
